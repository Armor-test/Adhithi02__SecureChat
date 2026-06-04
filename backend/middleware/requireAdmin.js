/**
 * Restrict SOC / simulation endpoints to admin role only.
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      error: {
        code: 'FORBIDDEN',
        message: 'Admin access required for this resource.',
        status: 403,
      },
    });
  }
  next();
}

module.exports = requireAdmin;
