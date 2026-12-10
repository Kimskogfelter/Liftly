import jwt from 'jsonwebtoken';
import { HttpError } from '../models/errorModel.js';

export const authMiddleware = async (req, res, next) => {
    const Authorization = req.headers.Authorization || req.headers.authorization;

    if (Authorization && Authorization.startsWith("Bearer")) {
        const token = Authorization.split(" ")[1];
        jwt.verify(token, process.env.JWT_SECRET, (err, info) => {
            if (err) {
                return next(new HttpError("Unauthorized. Invalid token", 401));
            }

            req.user = info;
            next();
        });
    } else {
        return next(new HttpError("Unauthorized. No token", 401));
    }
};

// Läser av token om användaren är inloggad, men släpper även igenom utloggade besökare
export const optionalAuthMiddleware = async (req, res, next) => {
    const Authorization = req.headers.Authorization || req.headers.authorization;

    if (Authorization && Authorization.startsWith("Bearer")) {
        const token = Authorization.split(" ")[1];
        jwt.verify(token, process.env.JWT_SECRET, (err, info) => {
            if (!err && info) {
                req.user = info;
            } else {
                req.user = null;
            }
            next();
        });
    } else {
        req.user = null;
        next();
    }
};