import React, { useState, useEffect } from "react";
import { Trash2, CheckCircle2, ArrowLeft, UploadCloud, FileText, X, ImagePlus } from "lucide-react";
import TemplateService from "../api/template";
import CardPlaceholder from "./CardPlaceholder";
import { getTemplateImageUrl } from "../utils/assetUrl";

const initialFormData = {
  name: "",
  card_content: "",
  template_link: "",
  template_type: "paid",
  price: "",
  template_content: "",
  template_description: "",
  template_tags: "",
  template_category: "",
  template_subcategory: "",
  status: "published",
};

const EditTemplate = ({ setActiveMenu }) => {
  const [templateId, setTemplateId] = useState(null);
  const [formData, setFormData] = useState(initialFormData);
  const [cardImagePreview, setCardImagePreview] = useState(""); // existing card image URL
  const [cardImageFile, setCardImageFile] = useState(null);     // new card image (File)
  const [cardImgError, setCardImgError] = useState(false);
  const [existingGallery, setExistingGallery] = useState([]);   // existing template_images filenames
  const [galleryFiles, setGalleryFiles] = useState([]);         // new gallery images (File[])
  const [currentFileName, setCurrentFileName] = useState("");
  const [templateFile, setTemplateFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    const storedId = localStorage.getItem("editTemplateId");
    if (!storedId) {
      setError("No template selected to edit");
      setLoading(false);
      return;
    }
    setTemplateId(storedId);

    const fetchTemplate = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await TemplateService.getTemplateById(storedId);

        if (response.status === "Success" && response.template) {
          const t = response.template;
          setFormData({
            name: t.name || "",
            card_content: t.card_content || "",
            template_link: t.template_link || "",
            template_type: t.template_type || "paid",
            price: t.price ?? "",
            template_content: t.template_content || "",
            template_description: t.template_description || "",
            template_tags: (t.template_tags || []).join(", "),
            template_category: t.template_category || "",
            template_subcategory: t.template_subcategory || "",
            status: t.status || "published",
          });
          setCardImagePreview(t.card_image ? getTemplateImageUrl(t.card_image) : "");
          setExistingGallery(Array.isArray(t.template_images) ? t.template_images : []);
          setCurrentFileName(t.template_file_original || "");
        } else {
          setError(response.message || "Failed to fetch template");
        }
      } catch (err) {
        console.error("Error fetching template:", err);
        setError(err.message || "Failed to fetch template");
      } finally {
        setLoading(false);
      }
    };

    fetchTemplate();
  }, []);

  useEffect(() => {
    return () => localStorage.removeItem("editTemplateId");
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "template_type" && value === "free") next.price = "0";
      return next;
    });
  };

  const isFree = formData.template_type === "free";

  const handleTemplateFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) setTemplateFile(file);
  };

  const handleCardImageSelect = (e) => {
    const file = e.target.files[0];
    if (file) { setCardImageFile(file); setCardImgError(false); }
    e.target.value = "";
  };

  const handleGallerySelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length) setGalleryFiles((prev) => [...prev, ...files].slice(0, 5));
    e.target.value = "";
  };

  const removeGalleryFile = (idx) => setGalleryFiles((prev) => prev.filter((_, i) => i !== idx));

  const handleCancel = () => setActiveMenu("Template");

  const handleSubmit = async (status) => {
    if (!formData.name.trim()) {
      setError("Please enter a title");
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      const payload = {
        ...formData,
        status,
        price: isFree ? 0 : formData.price,
      };
      if (templateFile) payload.template_file = templateFile;
      if (cardImageFile) payload.card_image = cardImageFile;
      if (galleryFiles.length) payload.template_images = galleryFiles;
      const response = await TemplateService.updateTemplate(templateId, payload);

      if (response.status === "Success") {
        setSuccess(status === "draft" ? "Saved as draft!" : "Template published!");
        setTimeout(() => setActiveMenu("Template"), 1500);
      } else {
        setError(response.message || "Failed to update template");
      }
    } catch (err) {
      console.error("Error updating template:", err);
      setError(err.message || "Failed to update template");
    } finally {
      setLoading(false);
    }
  };

  if (loading && !formData.name) {
    return (
      <div className="flex flex-col w-full h-full px-4 sm:px-6 lg:px-10 py-6 overflow-y-auto">
        <div className="mt-4 p-4 bg-creamAlt text-terracotta rounded-md">
          Loading template data...
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col w-full h-full px-4 sm:px-6 lg:px-10 py-6 overflow-y-auto">
      <div className="w-full bg-ink text-white flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-3 rounded-t-md">
        <div className="flex items-center gap-3">
          <button
            className="flex items-center gap-2 text-white hover:text-line transition"
            onClick={handleCancel}
            disabled={loading}
          >
            <ArrowLeft size={18} />
            <span className="font-semibold"><span className="hidden sm:inline">Back to Main Section</span><span className="sm:hidden">Back</span></span>
          </button>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <button
            type="button"
            className="flex items-center gap-2 bg-paper/10 text-white border border-white/40 px-3 py-1.5 rounded-md hover:bg-paper/20 transition"
            onClick={() => handleSubmit("draft")}
            disabled={loading}
          >
            <FileText size={16} /> <span>{loading ? "Saving..." : "Save as Draft"}</span>
          </button>
          <button
            type="button"
            className="flex items-center gap-2 bg-paper text-terracotta px-3 py-1.5 rounded-md hover:bg-creamAlt transition"
            onClick={() => handleSubmit("published")}
            disabled={loading}
          >
            <CheckCircle2 size={16} /> <span>{loading ? "Saving..." : "Publish"}</span>
          </button>
          <button
            type="button"
            className="flex items-center gap-2 bg-paper text-likeRed px-3 py-1.5 rounded-md hover:bg-[#F4DEDA] transition"
            onClick={handleCancel}
            disabled={loading}
          >
            <Trash2 size={16} /> <span>Cancel</span>
          </button>
        </div>
      </div>

      {success && (
        <div className="mt-4 p-4 bg-[#E3EEE5] text-successGreen rounded-md">{success}</div>
      )}
      {error && (
        <div className="mt-4 p-4 bg-[#F4DEDA] text-likeRed rounded-md">{error}</div>
      )}

      <form onSubmit={(e) => e.preventDefault()} className="flex flex-col lg:flex-row gap-6 mt-6 bg-paper rounded-lg shadow-sm border border-ink p-6">
        <div className="flex-1 flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label className="text-ink font-semibold">Title</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-ink font-semibold">Card Description</label>
            <textarea
              name="card_content"
              value={formData.card_content}
              onChange={handleInputChange}
              rows="2"
              className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta resize-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-ink font-semibold">Type</label>
              <select
                name="template_type"
                value={formData.template_type}
                onChange={handleInputChange}
                className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta"
                required
              >
                <option value="paid">Paid</option>
                <option value="free">Free</option>
              </select>
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-ink font-semibold">Price (₹)</label>
              <input
                type="number"
                name="price"
                min="0"
                value={isFree ? 0 : formData.price}
                onChange={handleInputChange}
                disabled={isFree}
                className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta disabled:opacity-60 disabled:cursor-not-allowed"
              />
              {isFree && (
                <p className="text-xs text-faint">Free templates are automatically priced ₹0.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-ink font-semibold">Category</label>
              <input
                type="text"
                name="template_category"
                value={formData.template_category}
                onChange={handleInputChange}
                className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta"
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-ink font-semibold">Subcategory</label>
              <input
                type="text"
                name="template_subcategory"
                value={formData.template_subcategory}
                onChange={handleInputChange}
                className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-ink font-semibold">Tags</label>
            <input
              type="text"
              name="template_tags"
              value={formData.template_tags}
              onChange={handleInputChange}
              placeholder="Comma separated"
              className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-ink font-semibold">Full Description</label>
            <textarea
              name="template_description"
              value={formData.template_description}
              onChange={handleInputChange}
              rows="4"
              className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta resize-none"
              required
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-ink font-semibold">Template Content</label>
            <textarea
              name="template_content"
              value={formData.template_content}
              onChange={handleInputChange}
              rows="4"
              className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta resize-none"
              required
            />
          </div>
        </div>

        <div className="lg:w-1/3 flex flex-col gap-3">
          {/* Card Image — click to replace */}
          <label className="text-ink font-semibold">Card Image</label>
          <div
            className="relative w-full h-44 border-2 border-dashed border-ink bg-cream rounded-md overflow-hidden flex items-center justify-center cursor-pointer hover:bg-creamAlt transition group"
            onClick={() => document.getElementById("edit-card-image-upload").click()}
          >
            {cardImageFile ? (
              <img src={URL.createObjectURL(cardImageFile)} alt="New card" className="w-full h-full object-cover" />
            ) : cardImagePreview && !cardImgError ? (
              <img src={cardImagePreview} alt="Card" className="w-full h-full object-cover" onError={() => setCardImgError(true)} />
            ) : (
              <CardPlaceholder label="Template" />
            )}
            <div className="absolute inset-0 bg-ink/0 group-hover:bg-ink/40 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
              <span className="flex items-center gap-2 text-white font-semibold text-sm"><ImagePlus size={18} /> Change image</span>
            </div>
            <input id="edit-card-image-upload" type="file" accept="image/*" onChange={handleCardImageSelect} className="hidden" />
          </div>
          {cardImageFile ? (
            <button type="button" onClick={() => setCardImageFile(null)} className="text-xs text-likeRed self-start -mt-1">
              Cancel — keep current image
            </button>
          ) : (
            <p className="text-xs text-muted2 -mt-1">Click the image to replace it (JPG, PNG, WebP).</p>
          )}

          {/* Gallery images — shown on the template detail page */}
          <label className="text-ink font-semibold mt-1">Gallery Images ({galleryFiles.length ? `${galleryFiles.length} new` : `${existingGallery.length} current`}/5)</label>
          {galleryFiles.length === 0 && existingGallery.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {existingGallery.map((fn, i) => (
                <div key={i} className="aspect-square rounded-md border border-line overflow-hidden bg-creamAlt">
                  <img src={getTemplateImageUrl(fn)} alt={`Gallery ${i + 1}`} className="w-full h-full object-cover"
                    onError={(e) => { e.currentTarget.style.opacity = 0; }} />
                </div>
              ))}
            </div>
          )}
          {galleryFiles.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {galleryFiles.map((file, idx) => (
                <div key={idx} className="relative aspect-square rounded-md border border-ink overflow-hidden group">
                  <img src={URL.createObjectURL(file)} alt={`New ${idx + 1}`} className="w-full h-full object-cover" />
                  <button type="button" onClick={() => removeGalleryFile(idx)}
                    className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition">
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div
            className="w-full min-h-16 border-2 border-dashed border-ink bg-cream rounded-md flex flex-col items-center justify-center text-faint text-sm text-center px-3 py-3 cursor-pointer hover:bg-creamAlt transition"
            onClick={() => document.getElementById("edit-gallery-upload").click()}
          >
            <UploadCloud className="mb-1 text-faint" size={22} />
            <p className="font-medium">{existingGallery.length ? "Upload new gallery images" : "Add gallery images"} (up to 5)</p>
            <input id="edit-gallery-upload" type="file" accept="image/*" multiple onChange={handleGallerySelect} className="hidden" />
          </div>
          {galleryFiles.length > 0 && (
            <p className="text-xs text-muted2 -mt-1">
              These {galleryFiles.length} image{galleryFiles.length > 1 ? "s" : ""} will <b>replace</b> the current gallery on save.{" "}
              <button type="button" onClick={() => setGalleryFiles([])} className="text-likeRed underline">Clear</button>
            </p>
          )}

          {/* Deliverable File */}
          <label className="text-ink font-semibold mt-2">Deliverable File</label>
          {currentFileName && !templateFile && (
            <div className="flex items-center gap-2 text-sm text-ink bg-cream border border-ink rounded-md px-3 py-2">
              <FileText size={18} className="text-terracotta shrink-0" />
              <span className="break-all">{currentFileName}</span>
            </div>
          )}
          <div
            className="w-full min-h-20 border-2 border-dashed border-ink bg-cream rounded-md flex flex-col items-center justify-center text-faint text-sm text-center px-3 py-3 cursor-pointer hover:bg-creamAlt transition"
            onClick={() => document.getElementById("edit-template-file-upload").click()}
          >
            {templateFile ? (
              <div className="flex items-center gap-2 text-ink">
                <FileText size={18} className="text-terracotta" />
                <span className="font-medium break-all">{templateFile.name}</span>
              </div>
            ) : (
              <>
                <UploadCloud className="mb-1 text-faint" size={22} />
                <p className="font-medium">{currentFileName ? "Replace file" : "Upload file"}</p>
              </>
            )}
            <input
              id="edit-template-file-upload"
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,.doc,.docx,.ppt,.pptx,.fig,.zip,.txt,.png,.jpg,.jpeg,.svg"
              onChange={handleTemplateFileSelect}
              className="hidden"
            />
          </div>
          {templateFile && (
            <button
              type="button"
              onClick={() => setTemplateFile(null)}
              className="text-xs text-likeRed self-start"
            >
              Cancel replacement
            </button>
          )}

          {/* Download Link */}
          <label className="text-ink font-semibold mt-2">Download Link</label>
          <input
            type="text"
            name="template_link"
            value={formData.template_link}
            onChange={handleInputChange}
            placeholder="e.g. Figma share link (optional)"
            className="w-full border border-ink bg-cream px-3 py-2 rounded-md focus:outline-none focus:ring-2 focus:ring-terracotta text-sm"
          />
        </div>
      </form>
    </div>
  );
};

export default EditTemplate;
