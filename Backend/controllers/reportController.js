const Rental = require("../models/Rental");
const Book = require("../models/Book");
const User = require("../models/User");
const Penalty = require("../models/Penalty");

// ── Rental Report ─────────────────────────────────────────────────────────────
const getRentalReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);

    const filter = Object.keys(dateFilter).length
      ? { createdAt: dateFilter }
      : {};

    const [total, byStatus] = await Promise.all([
      Rental.countDocuments(filter),
      Rental.aggregate([
        { $match: filter },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      total,
      byStatus,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate rental report.",
      error: error.message,
    });
  }
};

// ── Top Books Report ──────────────────────────────────────────────────────────
const getTopBooksReport = async (req, res) => {
  try {
    const topBooks = await Rental.aggregate([
      { $group: { _id: "$book", rentalCount: { $sum: 1 } } },
      { $sort: { rentalCount: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: "books",
          localField: "_id",
          foreignField: "_id",
          as: "book",
        },
      },
      { $unwind: "$book" },
      {
        $project: {
          "book.title": 1,
          "book.authors": 1,
          "book.coverImage": 1,
          rentalCount: 1,
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      topBooks,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate books report.",
      error: error.message,
    });
  }
};

// ── Penalty Revenue Report ────────────────────────────────────────────────────
const getPenaltyReport = async (req, res) => {
  try {
    const summary = await Penalty.aggregate([
      {
        $group: {
          _id: null,
          totalCharged: { $sum: "$totalAmount" },
          totalCollected: { $sum: "$paidAmount" },
          totalWaived: { $sum: "$waivedAmount" },
          totalPending: {
            $sum: {
              $subtract: [
                "$totalAmount",
                { $add: ["$paidAmount", "$waivedAmount"] },
              ],
            },
          },
        },
      },
    ]);

    return res.status(200).json({
      success: true,
      summary: summary[0] || {
        totalCharged: 0,
        totalCollected: 0,
        totalWaived: 0,
        totalPending: 0,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to generate penalty report.",
      error: error.message,
    });
  }
};

// ── Dashboard KPIs (Admin) ────────────────────────────────────────────────────
const getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalMembers,
      totalBooks,
      activeRentals,
      overdueRentals,
      pendingReservations,
      todayReturns,
    ] = await Promise.all([
      User.countDocuments({ role: "reader", status: "active" }),
      Book.countDocuments({ status: "active" }),
      Rental.countDocuments({ status: "collected" }),
      Rental.countDocuments({ status: "overdue" }),
      Rental.countDocuments({ status: "reserved" }),
      Rental.countDocuments({ status: "returned", returnedAt: { $gte: today } }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalMembers,
        totalBooks,
        activeRentals,
        overdueRentals,
        pendingReservations,
        todayReturns,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard stats.",
      error: error.message,
    });
  }
};

module.exports = {
  getRentalReport,
  getTopBooksReport,
  getPenaltyReport,
  getDashboardStats,
};