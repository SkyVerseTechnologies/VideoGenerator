const express = require('express');
const router = express.Router();
const databaseController = require('../controllers/database.controller');

// Database health check
router.get('/health', databaseController.getHealth);

// Courses & syllabus
router.post('/courses', databaseController.createCourse);
router.get('/courses/:courseId/syllabus', databaseController.getCourseSyllabus);
router.get('/courses/:courseId/syllabus/previous', databaseController.getPreviousTopics);
router.get('/courses/:courseId/syllabus/next', databaseController.getNextTopic);

// Teaching documents
router.post('/documents', databaseController.saveTeachingDocument);

// Student questions & learning history
router.post('/questions', databaseController.logStudentQuestion);
router.put('/learning-history', databaseController.upsertLearningHistory);

// RAG knowledge chunks & vector search
router.post('/rag/chunks', databaseController.saveRagChunk);
router.post('/rag/search', databaseController.searchRagChunks);

module.exports = router;