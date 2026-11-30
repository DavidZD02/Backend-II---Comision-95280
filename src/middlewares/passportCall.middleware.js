import passport from "passport";
import AppError from "../utils/appError.js";

export const passportCall = (strategy) => (req, res, next) => {
  passport.authenticate(strategy, { session: false }, (err, user, info, status) => {
    if (err) return next(err);
    if (!user) {
      return next(new AppError(info?.message ?? "No autenticado", status ?? 401));
    }
    req.user = user;
    next();
  })(req, res, next);
};