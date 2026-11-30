import User from "../models/User.js";
import AppError from "../utils/appError.js";

const DUPLICATE_KEY_ERROR = 11000;

export default class UsersDAO {
  async getByEmail(email) {
    return await User.findOne({ email }).lean();
  }

  async create(userData) {
    try {
      return await User.create(userData);
    } catch (error) {
      if (error.code === DUPLICATE_KEY_ERROR) {
        throw new AppError("El email ya está registrado", 409);
      }
      throw error;
    }
  }
}
