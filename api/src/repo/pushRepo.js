import { paramList } from './sql.js'

export function createPushRepo(db) {
  return {
    // Same device again (same endpoint): refresh its keys and owner rather than adding a row.
    async save({ staffId, endpoint, p256dh, auth, userAgent }) {
      await db.prepare(`INSERT INTO push_subscriptions (staff_id, endpoint, p256dh, auth, user_agent)
                        VALUES (?1, ?2, ?3, ?4, ?5)
                        ON CONFLICT (endpoint) DO UPDATE SET staff_id = ?1, p256dh = ?3, auth = ?4, user_agent = ?5`)
        .bind(staffId, endpoint, p256dh, auth, userAgent)
        .run()
    },

    async remove(endpoint, staffId) {
      await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?1 AND staff_id = ?2').bind(endpoint, staffId).run()
    },

    // Used when the push service says a device is gone (404/410).
    async removeEndpoint(endpoint) {
      await db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?1').bind(endpoint).run()
    },

    async listForStaff(staffIds) {
      if (staffIds.length === 0) return []
      const p = paramList()
      const ids = staffIds.map((id) => p.add(id)).join(', ')
      const { results } = await db.prepare(`SELECT staff_id, endpoint, p256dh, auth FROM push_subscriptions
                                            WHERE staff_id IN (${ids})`)
        .bind(...p.values)
        .all()
      return results
    }
  }
}
