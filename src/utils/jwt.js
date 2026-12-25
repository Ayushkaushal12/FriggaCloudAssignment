import jwt from 'jsonwebtoken';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;

  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    const error = new Error('Authentication is not configured. Set a JWT_SECRET of at least 32 characters.');
    error.statusCode = 500;
    throw error;
  }

  return secret;
};

export const signAuthToken = (userId) =>
  jwt.sign({ sub: userId.toString() }, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

export const verifyAuthToken = (token) =>
  jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
