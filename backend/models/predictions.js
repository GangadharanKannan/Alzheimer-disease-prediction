import pool from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';

export const createPrediction = async (userId, imagePath, predictionClass, confidence, brainAge, heatmapPath) => {
  const id = uuidv4();
  const query = `
    INSERT INTO predictions (id, user_id, image_path, prediction_class, confidence, brain_age, heatmap_path, created_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
    RETURNING *
  `;
  const result = await pool.query(query, [id, userId, imagePath, predictionClass, confidence, brainAge, heatmapPath]);
  return result.rows[0];
};

export const getPredictionsByUserId = async (userId) => {
  const query = `
    SELECT id, prediction_class, confidence, brain_age, heatmap_path, created_at
    FROM predictions
    WHERE user_id = $1
    ORDER BY created_at DESC
  `;
  const result = await pool.query(query, [userId]);
  return result.rows;
};

export const getPredictionById = async (predictionId, userId) => {
  const query = `
    SELECT *
    FROM predictions
    WHERE id = $1 AND user_id = $2
  `;
  const result = await pool.query(query, [predictionId, userId]);
  return result.rows[0];
};




