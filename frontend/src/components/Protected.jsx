import { useAuth } from '../lib/auth.jsx'

export default function Protected({ role, children }) {
  const { user } = useAuth()
  if (!user) return null
  if (role && user.role !== role) return null
  return children
}
