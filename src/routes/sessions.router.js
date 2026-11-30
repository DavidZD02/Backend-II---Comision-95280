import { Router } from "express";
import { register, login, current, logout } from "../controllers/sessions.controller.js";
import { auth } from "../middlewares/auth.middleware.js";
import { passportCall } from "../middlewares/passportCall.middleware.js";

export default function createSessionsRouter(sessionsService) {
  const router = Router();
  router.post("/register", passportCall("register"), register);
  router.post("/login", passportCall("login"), login);
  router.get("/current", auth, current);
  router.post("/logout", logout);

  return router;
}
