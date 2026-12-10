const express = require('express');
const controller = require('../controllers/complaintController');

const router = express.Router();

router.post('/', controller.createComplaint);
router.get('/', controller.getComplaints);
router.get('/:id', controller.getComplaintById);
router.put('/:id', controller.updateComplaint);
router.patch('/:id/status', controller.updateComplaintStatus);
router.post('/:id/replies', controller.addReply);
router.delete('/:id', controller.deleteComplaint);

module.exports = router;