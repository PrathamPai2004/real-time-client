import { createContext, useContext, useEffect, useState, useRef } from 'react'
import { io } from 'socket.io-client'
import { useAuth } from './AuthContext'

const SocketContext = createContext()
export const useSocket = () => useContext(SocketContext)

export function SocketProvider({ children }) {
  const { token } = useAuth()
  const [socket, setSocket] = useState(null)
  const [onlineUsers, setOnlineUsers] = useState([])
  const [notifications, setNotifications] = useState([])
  const socketRef = useRef(null)

  useEffect(() => {
    if (!token) { socketRef.current?.disconnect(); setSocket(null); return }

    const s = io('/', { auth: { token }, transports: ['websocket', 'polling'] })
    socketRef.current = s
    setSocket(s)

    s.on('connect', () => console.log('🔌 Socket connected:', s.id))
    s.on('connect_error', e => console.error('Socket error:', e.message))
    s.on('online_users', users => setOnlineUsers(users))
    s.on('notification', notif => setNotifications(prev => [notif, ...prev.slice(0, 49)]))

    return () => { s.disconnect(); setSocket(null) }
  }, [token])

  const clearNotifications = () => setNotifications([])

  return (
    <SocketContext.Provider value={{ socket, onlineUsers, notifications, clearNotifications }}>
      {children}
    </SocketContext.Provider>
  )
}
