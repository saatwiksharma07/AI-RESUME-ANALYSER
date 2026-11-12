// GO RESUME — LinkedIn connected identity
// The database is the canonical source of truth. LinkedIn is always scoped to
// the currently authenticated GO RESUME user.

import auth from "../_auth.js";

const { getCurrentUser, supabase } = auth;

export default async function handler(req, res) {
    res.setHeader("Cache-Control", "no-store");

    const currentUser = await getCurrentUser(req).catch(() => null);
    if (!currentUser?.id) return res.status(200).json({ connected: false });

    try {
        const rows = await supabase(
            `linkedin_connections?select=linkedin_sub,linkedin_name,linkedin_given_name,linkedin_family_name,linkedin_email,linkedin_picture,linkedin_locale,connected_at,updated_at&user_id=eq.${encodeURIComponent(currentUser.id)}&limit=1`
        );
        const connection = Array.isArray(rows) ? rows[0] : null;
        if (!connection) return res.status(200).json({ connected: false });

        return res.status(200).json({
            connected: true,
            profile: {
                userId: String(currentUser.id),
                sub: connection.linkedin_sub,
                name: connection.linkedin_name,
                given_name: connection.linkedin_given_name,
                family_name: connection.linkedin_family_name,
                email: connection.linkedin_email,
                picture: connection.linkedin_picture,
                locale: connection.linkedin_locale || null,
                connectedAt: connection.connected_at,
                updatedAt: connection.updated_at
            }
        });
    } catch (error) {
        console.error("LinkedIn status error", {
            category: String(error?.name || "Error").slice(0, 40),
            status: Number.isInteger(error?.status) ? error.status : undefined
        });
        return res.status(500).json({ connected: false, error: "Unable to check LinkedIn connection." });
    }
}
