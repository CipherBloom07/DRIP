import { verifyAccessToken } from '../utils/jwt.js';
import { RefreshToken, User, Role, UserProvince } from '../models/index.js';

export async function authenticate(req, res, next) {
  try {
    const token = req.cookies?.access_token ||
      (req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : null);
    if (!token) return res.status(401).json({ error: 'Authentication required' });

    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    if (!Number.isInteger(payload.sid) || payload.sid < 1) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    const session = await RefreshToken.findOne({
      where: {
        id: payload.sid,
        user_id: payload.sub,
        revoked: false,
      },
    });
    if (!session || session.expires_at <= new Date()) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }
    const idleMinutes = Number.parseInt(process.env.SESSION_IDLE_MINUTES || '30', 10);
    if (!Number.isInteger(idleMinutes) || idleMinutes < 1) {
      throw new Error('SESSION_IDLE_MINUTES must be a positive integer');
    }
    await session.update({ expires_at: new Date(Date.now() + idleMinutes * 60 * 1000) });

    const user = await User.findByPk(payload.sub, {
      include: [{ model: Role }],
      attributes: { exclude: ['password_hash', 'totp_secret'] },
    });
    if (!user || !user.is_active || !user.Role) {
      return res.status(401).json({ error: 'Account inactive or not found' });
    }
    const memberships=await UserProvince.findAll({where:{user_id:user.id},attributes:['province_id']});
    req.user = { id: user.id, username: user.username, role: user.Role.name, fullName: user.full_name, provinceId:user.province_id,districtId:user.district_id,provinceIds:memberships.map(m=>m.province_id) };
    return next();
  } catch (error) {
    return next(error);
  }
}