import passport from "passport";
import { Strategy as CustomStrategy } from "passport-custom";
import { Strategy as JwtStrategy } from "passport-jwt";
import { env } from "./env.config.js";

const cookieExtractor = (req) => req?.cookies?.currentUser ?? null;

export const initializePassport = (sessionsService) => {
  passport.use(
    "register",
    new CustomStrategy(async (req, done) => {
      try {
        const user = await sessionsService.register(req.body);
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.use(
    "login",
    new CustomStrategy(async (req, done) => {
      try {
        const user = await sessionsService.login(req.body);
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.use(
    "current",
    new JwtStrategy(
      { jwtFromRequest: cookieExtractor, secretOrKey: env.JWT_SECRET },
      (payload, done) => {
        const { id, email, role } = payload;
        return done(null, { id, email, role });
      },
    ),
  );
};