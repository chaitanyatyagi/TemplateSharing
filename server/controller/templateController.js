const Template = require("../model/templateModel");
const Order = require("../model/orderModel");
const multer = require("multer");
const sharp = require("sharp");
const path = require("path");
const fs = require("fs");

// Longest edge we store template images at. Big enough to stay crisp on retina
// in both the card (4:3) and the detail gallery, small enough to keep pages fast
// once encoded as WebP. We never upscale (withoutEnlargement), so smaller uploads
// are stored as-is; aspect ratio is ALWAYS preserved (no cropping here) — the
// 4:3 framing happens purely in CSS so a correctly-proportioned upload is shown
// whole. Recommended upload ratio for template cover + gallery images: 4:3.
const TEMPLATE_IMAGE_MAX_WIDTH = 2000;
const TEMPLATE_IMAGE_QUALITY = 92;

const templatesDir = path.join(__dirname, "../public/templates");
// Private directory for the actual downloadable deliverables. NOT served by
// express.static, so files can only be reached through the gated download route.
const templateFilesDir = path.join(__dirname, "../private/templates");
if (!fs.existsSync(templateFilesDir)) {
  fs.mkdirSync(templateFilesDir, { recursive: true });
}

const multerStorage = multer.memoryStorage();

// Image fields must be images; the deliverable (template_file) can be any type
// (xlsx, pdf, docx, figma export, zip, ...). Admin-only route, so we stay permissive.
const multerFilter = (req, file, cb) => {
  if (file.fieldname === "template_file") {
    cb(null, true);
  } else if (file.mimetype.startsWith("image")) {
    cb(null, true);
  } else {
    req.msg = "Only image is allowed";
    cb(null, false);
  }
};

const upload = multer({
  storage: multerStorage,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB cap for the deliverable file
  fileFilter: multerFilter,
});

exports.uploadImages = upload.fields([
  { name: "card_image", maxCount: 1 },
  { name: "template_images", maxCount: 5 },
  { name: "template_file", maxCount: 1 },
]);

// Turns a filename into a filesystem-safe, unique basename for the private dir.
const buildTemplateFileName = (originalname) => {
  const safe = String(originalname).replace(/[^a-zA-Z0-9._-]/g, "_");
  return `tf-${Date.now()}-${safe}`;
};

// Unique, filesystem-safe name for a public template image. The timestamp +
// random suffix prevents two uploads (or two templates) with the same original
// filename from overwriting each other, and busts the browser cache on replace.
// Output is always WebP, so we drop the original extension and append .webp.
const safeImgName = (prefix, originalname) => {
  const base = String(originalname)
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9._-]/g, "_");
  return `${prefix}-${Date.now()}-${Math.round(Math.random() * 1e4)}-${base}.webp`;
};

// Encode one uploaded image to a high-quality WebP, preserving aspect ratio and
// honouring EXIF orientation (phone photos). No cropping — the container's CSS
// aspect-ratio frames it. Returns nothing; writes the file to public/templates.
const writeTemplateImage = (buffer, filename) =>
  sharp(buffer)
    .rotate()
    .resize(TEMPLATE_IMAGE_MAX_WIDTH, null, { withoutEnlargement: true })
    .webp({ quality: TEMPLATE_IMAGE_QUALITY })
    .toFile(path.join(templatesDir, filename));

exports.resizeImages = async (req, res, next) => {
  if (!req.files) return next();

  // Persist the deliverable file (if any) to the private directory as-is.
  if (req.files["template_file"]) {
    const file = req.files["template_file"][0];
    const storedName = buildTemplateFileName(file.originalname);
    fs.writeFileSync(path.join(templateFilesDir, storedName), file.buffer);
    file.storedName = storedName;
  }

  try {
    if (req.files["card_image"]) {
      const mainImage = req.files["card_image"][0];
      mainImage.filename = safeImgName("cover", mainImage.originalname);
      await writeTemplateImage(mainImage.buffer, mainImage.filename);
    }

    if (req.files["template_images"]) {
      await Promise.all(
        req.files["template_images"].map(async (file, index) => {
          file.filename = safeImgName(`template-${index}`, file.originalname);
          await writeTemplateImage(file.buffer, file.filename);
        })
      );
    }
    next();
  } catch (err) {
    console.error("Template image processing failed:", err);
    next(err);
  }
};

exports.getTemplateById = async (req, res) => {
  try {
    const template = await Template.findById(req.params.templateId);
    // Drafts are only visible to admins.
    if (template && template.status === "draft" && req.role !== "admin") {
      return res.status(404).json({ status: "Error", message: "Template not found" });
    }
    return res.status(200).json({
      status: "Success",
      template,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ status: "Error", message: error.message });
    }
    res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};

exports.getAllTemplates = async (req, res) => {
  try {
    // Non-admins never see drafts.
    const filter = req.role === "admin" ? {} : { status: { $ne: "draft" } };
    const templates = await Template.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      status: "Success",
      templates,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ status: "Error", message: error.message });
    }
    res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};

exports.getAllTemplatesByCategory = async (req, res) => {
  try {
    const filter = { template_category: req.body.template_category };
    // Non-admins never see drafts.
    if (req.role !== "admin") filter.status = { $ne: "draft" };
    const templates = await Template.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({
      status: "Success",
      templates,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ status: "Error", message: error.message });
    }
    res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};

exports.createTemplate = async (req, res) => {
  try {
    let template_images = [];
    let card_image;
    let template_file;
    let template_file_original;
    if (req.msg == "Only image is allowed") {
      return res.status(400).json({
        status: "Error",
        message: "Only image is allowed",
      });
    }
    if (req.files) {
      if (req.files["card_image"]) {
        card_image = req.files["card_image"][0].filename;
      }
      if (req.files["template_images"]) {
        req.files["template_images"].map((file) => {
          template_images.push(file.filename);
        });
      }
      if (req.files["template_file"]) {
        const f = req.files["template_file"][0];
        template_file = f.storedName;
        template_file_original = f.originalname;
      }
    }

    const {
      name,
      card_content,
      template_title,
      template_url,
      template_type,
      price,
      template_content,
      template_description,
      template_tags,
      template_category,
      template_subcategory,
      template_link,
      status,
    } = req.body;

    // Single "Title" from the admin form: `name` is the source of truth and also
    // fills template_title (detail-page heading), so there's no duplicate field.
    const title = name || template_title;
    const publishState = status === "draft" ? "draft" : "published";

    // Free templates are always priced 0; paid templates use the entered price.
    const finalPrice = template_type === "free" ? 0 : Number(price);

    // Drafts can be saved incomplete; only a title is required. Published
    // templates must have the full set of fields. (Preview URL is no longer required.)
    const missingFields = [];
    if (!title) missingFields.push("title");
    if (publishState === "published") {
      if (!card_image) missingFields.push("card_image");
      if (!card_content) missingFields.push("card_content");
      if (!template_images.length) missingFields.push("template_images");
      if (!template_type) missingFields.push("template_type");
      if (template_type !== "free" && (price === undefined || price === null || price === "")) {
        missingFields.push("price");
      }
      if (!template_content) missingFields.push("template_content");
      if (!template_description) missingFields.push("template_description");
      if (!template_tags) missingFields.push("template_tags");
      if (!template_category) missingFields.push("template_category");
      if (!template_subcategory) missingFields.push("template_subcategory");
    }

    if (missingFields.length > 0) {
      return res.status(400).json({
        status: "Error",
        message: `The following fields are missing: ${missingFields.join(
          ", "
        )}`,
      });
    }
    const parsedTags = Array.isArray(template_tags)
      ? template_tags
      : String(template_tags || "")
          .split(",")
          .map((tag) => tag.trim())
          .filter(Boolean);

    const body = {
      name: title,
      card_image,
      card_content,
      template_images,
      template_title: title,
      template_url: template_url || "",
      template_file,
      template_file_original,
      template_link: template_link || "",
      template_type: template_type || "paid",
      price: Number.isFinite(finalPrice) ? finalPrice : 0,
      template_content,
      template_description,
      template_tags: parsedTags,
      template_category,
      template_subcategory,
      status: publishState,
    };
    const newTemplate = await Template.create(body);
    return res.status(201).json({
      status: "Success",
      message: "Template has been added successfully !",
      template: newTemplate,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ status: "Error", message: error.message });
    }
    return res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};

exports.updateTemplate = async (req, res) => {
  try {
    const { templateId } = req.params;
    const updateData = { ...req.body };
    // Images are only ever set from uploaded files, never from a text field.
    delete updateData.card_image;
    delete updateData.template_images;

    if (updateData.template_tags !== undefined && !Array.isArray(updateData.template_tags)) {
      updateData.template_tags = String(updateData.template_tags)
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean);
    }

    // Keep the single-title model in sync: name also drives template_title.
    if (updateData.name !== undefined) {
      updateData.template_title = updateData.name;
    }
    // Free templates are always priced 0.
    if (updateData.template_type === "free") {
      updateData.price = 0;
    } else if (updateData.price !== undefined && updateData.price !== "") {
      updateData.price = Number(updateData.price);
    }

    // Replace the deliverable file if a new one was uploaded.
    let oldFileToRemove;
    if (req.files && req.files["template_file"]) {
      const f = req.files["template_file"][0];
      const existing = await Template.findById(templateId).select("template_file");
      if (existing && existing.template_file) oldFileToRemove = existing.template_file;
      updateData.template_file = f.storedName;
      updateData.template_file_original = f.originalname;
    }

    // Replace images if new ones were uploaded (resizeImages already wrote them
    // to disk and set file.filename). Collect the old image files to clean up.
    const oldImagesToRemove = [];
    if (req.files && req.files["card_image"]) {
      const existing = await Template.findById(templateId).select("card_image");
      if (existing && existing.card_image) oldImagesToRemove.push(existing.card_image);
      updateData.card_image = req.files["card_image"][0].filename;
    }
    if (req.files && req.files["template_images"]) {
      const existing = await Template.findById(templateId).select("template_images");
      if (existing && existing.template_images?.length) oldImagesToRemove.push(...existing.template_images);
      updateData.template_images = req.files["template_images"].map((f) => f.filename);
    }

    const updatedTemplate = await Template.findByIdAndUpdate(
      templateId,
      updateData,
      { new: true, runValidators: true }
    );

    if (updatedTemplate && oldFileToRemove) {
      const oldPath = path.join(templateFilesDir, oldFileToRemove);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }
    // Remove replaced images that the template no longer references.
    if (updatedTemplate && oldImagesToRemove.length) {
      const stillUsed = new Set(
        [updatedTemplate.card_image, ...(updatedTemplate.template_images || [])].filter(Boolean)
      );
      oldImagesToRemove.forEach((fn) => {
        if (fn && !stillUsed.has(fn)) {
          const p = path.join(templatesDir, fn);
          if (fs.existsSync(p)) {
            try { fs.unlinkSync(p); } catch (e) { console.warn("Image cleanup failed:", fn, e.message); }
          }
        }
      });
    }
    if (!updatedTemplate) {
      return res
        .status(404)
        .json({ status: "Error", message: "Template not found" });
    }

    return res.status(200).json({
      status: "Success",
      message: "Template updated successfully",
      template: updatedTemplate,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ status: "Error", message: error.message });
    }
    return res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};

exports.deleteTemplate = async (req, res) => {
  try {
    const template = await Template.findByIdAndDelete(req.params.templateId);
    if (!template) {
      return res.status(404).json({
        status: "Error",
        message: "Template not found",
      });
    }

    const imageFiles = [template.card_image, ...(template.template_images || [])].filter(Boolean);
    imageFiles.forEach((filename) => {
      const filePath = path.join(templatesDir, filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    });

    // Remove the private deliverable file too.
    if (template.template_file) {
      const deliverablePath = path.join(templateFilesDir, template.template_file);
      if (fs.existsSync(deliverablePath)) fs.unlinkSync(deliverablePath);
    }

    return res.status(200).json({
      status: "Success",
      message: "Template deleted successfully",
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({ status: "Error", message: error.message });
    }
    res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};

// Ownership-gated download of a template's deliverable.
// Allowed ONLY when the requester has a COMPLETED order containing this template
// (no admin/free bypass — a failed or pending payment never unlocks it). Streams
// the private file, or returns the external link when delivered as a link.
exports.downloadTemplate = async (req, res) => {
  try {
    const { templateId } = req.params;
    const template = await Template.findById(templateId);
    if (!template) {
      return res.status(404).json({ status: "Error", message: "Template not found" });
    }

    // Download is gated strictly on a COMPLETED order for THIS user containing
    // this template. No admin / free-type shortcuts: pending or failed payments
    // (and anyone without a completed order) cannot download. Free templates are
    // still obtained the normal way — a ₹0 checkout creates a completed order.
    const order = await Order.findOne({
      userId: req.userId,
      orderStatus: "completed",
      "items.templateId": templateId,
    }).select("_id");

    if (!order) {
      return res.status(403).json({
        status: "Error",
        message: "You can download this template only after a successful purchase.",
      });
    }

    if (template.template_file) {
      const filePath = path.join(templateFilesDir, template.template_file);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          status: "Error",
          message: "Template file is no longer available. Please contact support.",
        });
      }
      return res.download(filePath, template.template_file_original || template.template_file);
    }

    if (template.template_link) {
      return res.status(200).json({
        status: "Success",
        message: "Template is delivered via link",
        link: template.template_link,
      });
    }

    return res.status(404).json({
      status: "Error",
      message: "No downloadable file is attached to this template yet.",
    });
  } catch (error) {
    return res.status(500).json({
      status: "Error",
      message: error.message,
    });
  }
};
