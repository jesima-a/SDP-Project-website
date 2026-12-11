# Packaged Commodity Label Compliance Checker

A frontend academic prototype built with HTML, CSS, JavaScript, Bootstrap 5 and Tesseract.js.

## Run in Visual Studio Code
1. Extract `Packaged_Commodity_Compliance_Project.zip`.
2. Open the extracted folder in Visual Studio Code.
3. Install the **Live Server** extension (by Ritwick Dey), if you do not already have it.
4. Right-click `index.html` and choose **Open with Live Server**.
5. Keep an internet connection available. Bootstrap, Bootstrap Icons and Tesseract.js are loaded from CDNs.

You can also open `index.html` directly in a modern browser, but Live Server is recommended.

## Files
- `index.html` — page structure and Bootstrap layout
- `styles.css` — custom responsive styling
- `app.js` — image upload, OCR, basic declaration checks and report display

## Features
- Responsive home page and navigation
- Demo account modal (not connected to a database)
- Product label image upload and preview
- OCR text extraction in the browser using Tesseract.js
- Editable OCR text area
- Basic checks for product name, net quantity, MRP, manufacturer/packer, date, consumer-care contact, address and conditional country-of-origin information
- Field-wise report and print option
- Sample text button for testing without an image

## Important limitations
This is a frontend demonstration only:
- Login is a UI demo; there is no secure registration, authentication or database.
- OCR accuracy depends on image quality, language and layout.
- The JavaScript checks are simple pattern checks, not a complete implementation of every applicable Legal Metrology rule.
- Country-of-origin checking is conditional and requires manual confirmation of import status.
- The output is not an official legal compliance certificate. Verify current rules and all extracted information manually.

## Quick test
Click **Load sample text**, then **Validate declarations**. To test OCR, upload a clear label image and click **Extract text with OCR**.
