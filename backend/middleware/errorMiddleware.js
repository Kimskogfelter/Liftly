// URL:er eller rutter som inte finns
// fångar upp URL:er/routrar som inte finns (404)
export const notFoundEndpoint = (req, res, next) => {
  res.status(404).json({
    message: `Not found - ${req.originalUrl}`
  });
};

// middleware för error
// skickar statuskod och felmeddelande till klienten
export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  // Hämta statuskod men kontrollera att det är ett giltigt heltal
  let statusCode = error.code || error.statusCode || error.status || 500;
  let errorMessage = error.message || "An unknown error occured.";

  // Om koden är en sträng (t.ex. Multer-fel som 'LIMIT_FILE_SIZE' eller 'LIMIT_UNEXPECTED_FILE'), sätt lämplig statuskod
  if (typeof statusCode !== 'number' || isNaN(statusCode)) {
    statusCode =
      error.code === 'LIMIT_FILE_SIZE' || error.code === 'LIMIT_UNEXPECTED_FILE'
        ? 400
        : 500;
  }

  // Om filen överskrider tillåten storlek, ge ett tydligt meddelande med 150MB-gränsen
  if (error.code === 'LIMIT_FILE_SIZE') {
    errorMessage = "File too large. Max file size is 150MB.";
  }

  // Om för många filer skickas eller ett oväntat fält fångas av Multer, ge ett tydligt meddelande
  if (error.code === 'LIMIT_UNEXPECTED_FILE') {
    errorMessage =
      "Too many files or unexpected upload field (max 10 media files allowed).";
  }

  res.status(statusCode).json({
    message: errorMessage
  });
};