import AppError from "./appError.js";

export const validateRequiredStrings = (fields) => {
  const entries = Object.entries(fields);

  // 1. Campos que no vienen
  const missing = entries
    .filter(([, value]) => value === undefined || value === null)
    .map(([key]) => key);
  AppError.assert(
    missing.length === 0,
    `Faltan campos obligatorios: ${missing.join(", ")}`,
    400,
  );

  const notStrings = entries
    .filter(([, value]) => typeof value !== "string")
    .map(([key]) => key);
  AppError.assert(
    notStrings.length === 0,
    `Los siguientes campos deben ser de tipo string: ${notStrings.join(", ")}`,
    400,
  );

  const emptyAfterTrim = entries
    .filter(([, value]) => typeof value === "string" && value.trim() === "")
    .map(([key]) => key);
  AppError.assert(
    emptyAfterTrim.length === 0,
    `Los siguientes campos no pueden estar vacíos: ${emptyAfterTrim.join(", ")}`,
    400,
  );
};
