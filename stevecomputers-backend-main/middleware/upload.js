const multer = require("multer");
const cloudinary = require("../config/cloudinary");

// store file in memory (NOT disk)
const storage = multer.memoryStorage();

const upload = multer({ storage });

// upload to cloudinary manually
const uploadToCloudinary = async (file) => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      { folder: "products" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    ).end(file.buffer);
  });
};

module.exports = { upload, uploadToCloudinary };