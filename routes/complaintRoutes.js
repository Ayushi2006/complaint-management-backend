const express = require('express');
const complaintController = require('../controllers/complaintController');

const router = express.Router();

router.post('/', complaintController.createComplaint);
router.get('/', complaintController.getComplaints);
router.get('/:id', complaintController.getComplaintById);
router.put('/:id', complaintController.updateComplaint);
router.patch('/:id/status', complaintController.updateComplaintStatus);
router.delete('/:id', complaintController.deleteComplaint);

module.exports = router;
