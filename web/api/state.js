// Lưu và đọc dữ liệu nợ trong Upstash Redis. Mọi yêu cầu phải có đúng APP_PASSWORD.
const crypto = require("crypto");
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PASS = process.env.APP_PASSWORD || "";
const KEY = "quan-ly-no", HIST = "quan-ly-no:history", MAX = 1e6;

async function redis(...cmd) {
  const r = await fetch(URL_, { method: "POST", headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || "Redis " + r.status);
  return j.result;
}
const hash = s => crypto.createHash("sha256").update(s).digest();
// Chỉ ghi khi máy gửi lên đang giữ đúng phiên bản mới nhất; giữ lại 50 bản trước đó
const CAS = `local c=redis.call('GET',KEYS[1])
local rev=0
if c then rev=tonumber(string.match(c,'^{"rev":(%d+)')) end
if rev~=tonumber(ARGV[1]) then return 0 end
if c then redis.call('LPUSH',KEYS[2],c) redis.call('LTRIM',KEYS[2],0,49) end
redis.call('SET',KEYS[1],ARGV[2])
return 1`;

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const out = (code, body) => res.status(code).json(body);
  try {
    if (!URL_ || !TOKEN) return out(503, { error: "Chưa kết nối database Upstash Redis trên Vercel." });
    if (PASS.length < 12) return out(503, { error: "Biến APP_PASSWORD trên Vercel phải có ít nhất 12 ký tự." });
    // Tối đa 20 lần sai mỗi 15 phút cho mỗi IP; kiểm tra trước khi so mật khẩu
    const k = "quan-ly-no:fail:" + String(req.headers["x-real-ip"] || "?");
    if (Number(await redis("GET", k)) >= 20) return out(429, { error: "Sai mật khẩu quá nhiều lần. Thử lại sau 15 phút." });
    const given = decodeURIComponent(String(req.headers.authorization || "").replace(/^Bearer /, ""));
    if (!crypto.timingSafeEqual(hash(given), hash(PASS))) {
      if (await redis("INCR", k) === 1) await redis("EXPIRE", k, 900);
      return out(401, { error: "Sai mật khẩu." });
    }
    const read = async () => { const c = await redis("GET", KEY); return c ? JSON.parse(c) : { rev: 0, at: null, state: null }; };
    if (req.method === "GET") return out(200, await read());
    if (req.method !== "PUT") return out(405, { error: "Không hỗ trợ." });
    const { rev, state } = req.body || {};
    if (!Number.isInteger(rev) || !state || state.v !== 1 || !Array.isArray(state.loans) || !Array.isArray(state.borrows)) return out(400, { error: "Dữ liệu không hợp lệ." });
    const next = { rev: rev + 1, at: new Date().toISOString(), state }, text = JSON.stringify(next);
    if (text.length > MAX) return out(413, { error: "Dữ liệu quá lớn." });
    if (await redis("EVAL", CAS, 2, KEY, HIST, rev, text) !== 1) return out(409, await read());
    return out(200, { rev: next.rev, at: next.at });
  } catch (e) {
    console.error(e.message);
    return out(500, { error: "Máy chủ lỗi, sẽ thử lại sau." });
  }
};
