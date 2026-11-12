// GO RESUME — LinkedIn disconnect
import auth from "../_auth.js";
const { getCurrentUser, supabase, isSameOriginRequest } = auth;
export default async function handler(req, res) {
    if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
    if (!isSameOriginRequest(req)) return res.status(403).json({ error: "Cross-origin account changes are not allowed." });
    const currentUser = await getCurrentUser(req).catch(() => null);
    res.setHeader("Set-Cookie", "goResumeLinkedIn=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    res.setHeader("Cache-Control", "no-store");
    if (!currentUser?.id) return res.status(200).json({ connected: false });
    try {
        await supabase(`linkedin_connections?user_id=eq.${encodeURIComponent(currentUser.id)}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
        return res.status(200).json({ connected: false });
    } catch (error) {
        console.error("LinkedIn disconnect error", {
            category: String(error?.name || "Error").slice(0, 40),
            status: Number.isInteger(error?.status) ? error.status : undefined
        });
        return res.status(500).json({ connected: true, error: "Unable to disconnect LinkedIn right now." });
    }
}