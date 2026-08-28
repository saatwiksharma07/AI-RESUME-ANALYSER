// GO RESUME — LinkedIn session logout
// Clears the HttpOnly LinkedIn identity cookie on the server.

export default function handler(req, res) {
    res.setHeader("Set-Cookie", "goResumeLinkedIn=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ connected: false });
}
