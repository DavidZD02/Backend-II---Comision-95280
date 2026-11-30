import passport from "passport";
import { Strategy as CustomStrategy } from "passport-custom";
import { Strategy as JwtStrategy } from "passport-jwt";
import { env } from "./env.config.js";

export const initializePassport = (sessionsService) => {
  passport.use(
    "register",
    new CustomStrategy({ passReqToCallback: true }, async (req, done) => {
      try {
        const { first_name, last_name, email, password } = req.body;
        const user = await sessionsService.register({
          first_name,
          last_name,
          email,
          password,
        });
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );

  passport.use(
    "login",
    new CustomStrategy({ passReqToCallback: true }, async (req, done) => {
      try {
        const { email, password } = req.body;
        const user = await sessionsService.login({ email, password });
        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }),
  );
};
