const { defaultMaxListeners } = require("connect-mongo");
const mongoose = require("mongoose");

const ConfigSchema = new mongoose.Schema({
  configId: { type: String, required: true, unique: true },
  instagramId: { type: String, required: true },
  settings: {
    layout: { type: String, default: "grid-4" },
    showHeader: { type: Boolean, default: true },
    showCaption: { type: String, default: "Hover" }, 
    rows:{type: Number, default:2},

    // Styling options
    postGap: { type: String, default: "16px" },              // --gap-grid
    borderRadius: { type: String, default: "12px" },         // --radius-card
    bgColor: { type: String, default: "#111" },              // --color-bg
    textColor: { type: String, default: "#fff" },            // --color-text

    // Button styles
    buttonColor: { type: String, default: "#0095f6" },       // --btn-bg
    buttonHoverColor: { type: String, default: "#0077cc" },  // --btn-hover-bg
    buttonTextColor: { type: String, default: "#fff" },      // --btn-text
    buttonRadius: { type: String, default: "6px" },          // --btn-radius
    buttonPadding:{type:String, default:"20px"},
    buttonFontSize:{type:String,default:"14px" }
  },
});

module.exports = mongoose.model("Config", ConfigSchema);
