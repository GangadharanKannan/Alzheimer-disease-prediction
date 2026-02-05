import pool from '../config/database.js';
import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';

export const createUser = async (name, email, password, age) => {
  const id = uuidv4();
  const passwordHash = await bcrypt.hash(password, 10);
  const query = `
    INSERT INTO users (id, name, email, password_hash, age, created_at)
    VALUES ($1, $2, $3, $4, $5, NOW())
    RETURNING id, name, email, age, created_at
  `;
  const result = await pool.query(query, [id, name, email, passwordHash, age]);
  return result.rows[0];
};

export const getUserByEmail = async (email) => {
  const query = 'SELECT * FROM users WHERE email = $1';
  const result = await pool.query(query, [email]);
  return result.rows[0];
};

export const getUserById = async (id) => {
  const query = 'SELECT id, name, email, age, created_at FROM users WHERE id = $1';
  const result = await pool.query(query, [id]);
  return result.rows[0];
};

export const verifyPassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};




