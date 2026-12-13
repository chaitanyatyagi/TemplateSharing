const mongoose = require("mongoose")

const orderItemSchema = new mongoose.Schema({
    templateId: String,
    templateName: String,
    price: Number,
    quantity: {
        type: Number,
        default: 1
    },
}, { _id: false })

const orderSchema = new mongoose.Schema({
    orderId:String,
    items: [orderItemSchema],
    userId:String,
    orderStatus:{
        type:String,
        enum:["pending","completed","failed"],
        default:"pending"
    },
    orderDate:{
        type:Date,
        default:Date.now
    },
    subtotal:Number,      // sum of paid item prices (free items = 0)
    gst:Number,           // 18% of subtotal
    platformFee:Number,   // ₹3 per paid item unit
    orderAmount:Number,   // final charged total = subtotal + gst + platformFee
    paymentMethod:{
        type:String,
        enum:["credit_card","debit_card","paypal","razorpay","free"],
        default:"razorpay"
    },
    razorpayOrderId:String,
    razorpayPaymentId:String,
    userEmail:String,
    userPhone:String,
    userName:String,
    userCity:String,
    userState:String,
    userCountry:String,
    userZip:String,
}, { timestamps: true })

const Order = mongoose.model("Order", orderSchema)
module.exports = Order