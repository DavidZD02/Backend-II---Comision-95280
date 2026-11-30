import passport from "passport";
import AppError from "../utils/appError.js";

export const passportCall = (strategy) => (req, res, next) => {
  passport.authenticate(strategy, { session: false }, (err, user) => {
    if (err) return next(err);
    if (!user) return next(new AppError("No autenticado", 401));
    req.user = user;
    next();
  })(req, res, next);
};
