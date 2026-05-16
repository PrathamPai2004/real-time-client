import { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { useSocket } from '../context/SocketContext'
import axios from 'axios'
import EmojiPicker from 'emoji-picker-react'
import { formatDistanceToNow, format } from 'date-fns'

export default function Chat() {
  const { user, logout } = useAuth()
  const { socket, onlineUsers, notifications } = useSocket()

  const [rooms, setRooms] = useState([])
  const [activeRoom, setActiveRoom] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [msgSearch, setMsgSearch] = useState('')
  const [showEmoji, setShowEmoji] = useState(false)
  const [showNotifs, setShowNotifs] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showNewRoom, setShowNewRoom] = useState(false)
  const [replyTo, setReplyTo] = useState(null)
  const [typing, setTyping] = useState([])
  const [sidebarTab, setSidebarTab] = useState('rooms')
  const [profileEdit, setProfileEdit] = useState({ name: user?.name || '', bio: '', avatar: '' })
  const [newRoom, setNewRoom] = useState({ name: '', description: '' })
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(true)

  const messagesEndRef = useRef(null)
  const typingTimeout = useRef(null)
  const { updateProfile } = useAuth()
  const { clearNotifications } = useSocket()

  // Load rooms
  useEffect(() => {
    axios.get('/rooms').then(r => setRooms(r.data.rooms))
    axios.get('/auth/users').then(r => setUsers(r.data.users))
  }, [])

  // Socket events
  useEffect(() => {
    if (!socket) return
    socket.on('new_message', msg => {
      if (activeRoom && msg.room === activeRoom._id) {
        setMessages(prev => [...prev, msg])
        scrollToBottom()
      }
      setRooms(prev => prev.map(r => r._id === msg.room ? { ...r, lastMessage: msg } : r))
    })
    socket.on('typing', ({ userId, userName, roomId }) => {
      if (roomId === activeRoom?._id && userId !== user.id) {
        setTyping(prev => [...new Set([...prev, userName])])
        clearTimeout(typingTimeout.current)
        typingTimeout.current = setTimeout(() => setTyping([]), 2500)
      }
    })
    socket.on('message_reaction', ({ messageId, reactions }) => {
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, reactions } : m))
    })
    socket.on('message_deleted', ({ messageId }) => {
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, deleted: true, content: 'Message deleted' } : m))
    })
    return () => { socket.off('new_message'); socket.off('typing'); socket.off('message_reaction'); socket.off('message_deleted') }
  }, [socket, activeRoom])

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  useEffect(scrollToBottom, [messages])

  const joinRoom = async (room) => {
    if (activeRoom) socket?.emit('leave_room', activeRoom._id)
    setActiveRoom(room); setMessages([]); setPage(1); setHasMore(true); setReplyTo(null); setMsgSearch('')
    socket?.emit('join_room', room._id)
    try {
      setLoading(true)
      const { data } = await axios.get(`/messages/${room._id}?page=1`)
      setMessages(data.messages.reverse())
      setHasMore(data.hasMore)
    } finally { setLoading(false) }
  }

  const loadMore = async () => {
    if (!hasMore || loading) return
    const nextPage = page + 1; setPage(nextPage)
    const { data } = await axios.get(`/messages/${activeRoom._id}?page=${nextPage}`)
    setMessages(prev => [...data.messages.reverse(), ...prev])
    setHasMore(data.hasMore)
  }

  const sendMessage = async (e) => {
    e?.preventDefault()
    if (!input.trim() || !activeRoom) return
    socket?.emit('send_message', { roomId: activeRoom._id, content: input.trim(), replyTo: replyTo?._id || null })
    setInput(''); setReplyTo(null); setShowEmoji(false)
  }

  const handleTyping = (e) => {
    setInput(e.target.value)
    socket?.emit('typing', { roomId: activeRoom?._id })
  }

  const reactToMessage = (msgId, emoji) => {
    socket?.emit('react_message', { messageId: msgId, emoji })
  }

  const deleteMessage = (msgId) => {
    socket?.emit('delete_message', { messageId: msgId })
  }

  const onEmojiClick = (emojiData) => {
    setInput(prev => prev + emojiData.emoji)
  }

  const createRoom = async (e) => {
    e.preventDefault()
    const { data } = await axios.post('/rooms', newRoom)
    setRooms(prev => [data.room, ...prev])
    setShowNewRoom(false); setNewRoom({ name: '', description: '' })
    joinRoom(data.room)
  }

  const startDM = async (targetUser) => {
    const { data } = await axios.post('/rooms/dm', { targetUserId: targetUser._id })
    if (!rooms.find(r => r._id === data.room._id)) setRooms(prev => [data.room, ...prev])
    joinRoom(data.room)
  }

  const saveProfile = async (e) => {
    e.preventDefault()
    await updateProfile(profileEdit)
    setShowProfile(false)
  }

  const searchMessages = async () => {
    if (!msgSearch.trim() || !activeRoom) return
    const { data } = await axios.get(`/messages/${activeRoom._id}/search?q=${msgSearch}`)
    setMessages(data.messages.reverse())
    setHasMore(false)
  }

  const filteredRooms = rooms.filter(r => r.name.toLowerCase().includes(search.toLowerCase()))
  const filteredUsers = users.filter(u => u.name.toLowerCase().includes(search.toLowerCase()))

  const isOnline = (uid) => onlineUsers.includes(String(uid))

  const getInitials = (name) => (name || 'U').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)

  return (
    <div className="chat-app">
      {/* ── SIDEBAR ── */}
      <aside className="sidebar">
        <div className="sidebar-top">
          <div className="brand"><i className="fas fa-comments" /><span>ChatSphere</span></div>
          <div className="sidebar-actions">
            <button className="icon-btn notif-btn" onClick={() => { setShowNotifs(s => !s); clearNotifications() }}>
              <i className="fas fa-bell" />
              {notifications.length > 0 && <span className="badge">{notifications.length}</span>}
            </button>
            <button className="icon-btn" onClick={() => setShowProfile(s => !s)}><i className="fas fa-user-circle" /></button>
            <button className="icon-btn" onClick={logout}><i className="fas fa-sign-out-alt" /></button>
          </div>
        </div>

        {/* User info bar */}
        <div className="user-bar">
          <div className={`avatar sm ${isOnline(user?.id) ? 'online' : ''}`}>{user?.avatar || getInitials(user?.name)}</div>
          <div><p className="user-name">{user?.name}</p><small className="status-dot online-text">● Online</small></div>
        </div>

        {/* Search */}
        <div className="search-box">
          <i className="fas fa-search" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search rooms & users..." />
        </div>

        {/* Tabs */}
        <div className="tabs">
          <button className={sidebarTab === 'rooms' ? 'active' : ''} onClick={() => setSidebarTab('rooms')}><i className="fas fa-hashtag" /> Rooms</button>
          <button className={sidebarTab === 'dms' ? 'active' : ''} onClick={() => setSidebarTab('dms')}><i className="fas fa-user" /> Direct</button>
        </div>

        {/* Room / User list */}
        <div className="room-list">
          {sidebarTab === 'rooms' && (
            <>
              <div className="list-header">
                <span>Channels</span>
                <button className="icon-btn sm" onClick={() => setShowNewRoom(true)}><i className="fas fa-plus" /></button>
              </div>
              {filteredRooms.filter(r => r.type === 'group').map(room => (
                <div key={room._id} className={`room-item ${activeRoom?._id === room._id ? 'active' : ''}`} onClick={() => joinRoom(room)}>
                  <div className="room-icon">#</div>
                  <div className="room-info">
                    <p>{room.name}</p>
                    {room.lastMessage && <small>{room.lastMessage.content?.slice(0, 30)}...</small>}
                  </div>
                </div>
              ))}
            </>
          )}
          {sidebarTab === 'dms' && filteredUsers.map(u => (
            <div key={u._id} className="room-item" onClick={() => startDM(u)}>
              <div className={`avatar sm ${isOnline(u._id) ? 'online' : ''}`}>{u.avatar || getInitials(u.name)}</div>
              <div className="room-info">
                <p>{u.name}</p>
                <small className={isOnline(u._id) ? 'online-text' : 'offline-text'}>{isOnline(u._id) ? '● Online' : '○ Offline'}</small>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* ── MAIN CHAT ── */}
      <main className="chat-main">
        {activeRoom ? (
          <>
            {/* Chat Header */}
            <div className="chat-header">
              <div className="chat-header-left">
                <h2>{activeRoom.type === 'group' ? `# ${activeRoom.name}` : activeRoom.name}</h2>
                {activeRoom.description && <p>{activeRoom.description}</p>}
              </div>
              <div className="chat-header-right">
                <div className="msg-search-wrap">
                  <input value={msgSearch} onChange={e => setMsgSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && searchMessages()} placeholder="Search messages..." />
                  <button onClick={searchMessages}><i className="fas fa-search" /></button>
                </div>
                <span className="online-count"><i className="fas fa-circle" /> {onlineUsers.length} online</span>
              </div>
            </div>

            {/* Messages */}
            <div className="messages-wrap">
              {hasMore && <button className="load-more" onClick={loadMore}>Load older messages</button>}
              {loading && <div className="loader-sm"><div className="spinner sm" /></div>}
              {messages.map((msg, i) => {
                const isMine = msg.sender?._id === user?.id || msg.sender === user?.id
                const senderName = msg.sender?.name || 'Unknown'
                const showAvatar = i === 0 || messages[i-1]?.sender?._id !== msg.sender?._id
                return (
                  <div key={msg._id} className={`msg-group ${isMine ? 'mine' : 'theirs'}`}>
                    {!isMine && showAvatar && (
                      <div className="avatar sm msg-avatar">{msg.sender?.avatar || getInitials(senderName)}</div>
                    )}
                    <div className="msg-bubble-wrap">
                      {showAvatar && !isMine && <span className="msg-sender">{senderName}</span>}
                      {msg.replyTo && (
                        <div className="reply-preview">
                          <i className="fas fa-reply" /> Replying to: {msg.replyTo.content?.slice(0, 60)}
                        </div>
                      )}
                      <div className={`msg-bubble ${msg.deleted ? 'deleted' : ''}`}>
                        <span>{msg.deleted ? <i>Message deleted</i> : msg.content}</span>
                        <span className="msg-time">{format(new Date(msg.createdAt), 'HH:mm')}</span>
                      </div>
                      {/* Reactions */}
                      {msg.reactions?.length > 0 && (
                        <div className="reactions">
                          {msg.reactions.map((r, ri) => (
                            <span key={ri} className="reaction-chip" onClick={() => reactToMessage(msg._id, r.emoji)}>
                              {r.emoji} {r.users.length}
                            </span>
                          ))}
                        </div>
                      )}
                      {/* Message actions */}
                      {!msg.deleted && (
                        <div className="msg-actions">
                          {['👍','❤️','😂','😮','😢','🔥'].map(em => (
                            <button key={em} onClick={() => reactToMessage(msg._id, em)}>{em}</button>
                          ))}
                          <button onClick={() => setReplyTo(msg)}><i className="fas fa-reply" /></button>
                          {isMine && <button onClick={() => deleteMessage(msg._id)}><i className="fas fa-trash" /></button>}
                        </div>
                      )}
                    </div>
                    {isMine && showAvatar && (
                      <div className="avatar sm msg-avatar">{user?.avatar || getInitials(user?.name)}</div>
                    )}
                  </div>
                )
              })}
              {typing.length > 0 && (
                <div className="typing-indicator">
                  <span className="typing-dots"><span/><span/><span/></span>
                  {typing.join(', ')} {typing.length === 1 ? 'is' : 'are'} typing...
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="input-area">
              {replyTo && (
                <div className="reply-bar">
                  <i className="fas fa-reply" /> Replying to: <em>{replyTo.content?.slice(0, 60)}</em>
                  <button onClick={() => setReplyTo(null)}><i className="fas fa-times" /></button>
                </div>
              )}
              <form className="input-form" onSubmit={sendMessage}>
                <button type="button" className="icon-btn emoji-btn" onClick={() => setShowEmoji(s => !s)}>
                  <i className="fas fa-smile" />
                </button>
                {showEmoji && (
                  <div className="emoji-panel">
                    <EmojiPicker onEmojiClick={onEmojiClick} theme="dark" height={350} />
                  </div>
                )}
                <input
                  value={input}
                  onChange={handleTyping}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                  placeholder={`Message #${activeRoom.name}...`}
                  autoFocus
                />
                <button type="submit" className="send-btn" disabled={!input.trim()}>
                  <i className="fas fa-paper-plane" />
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="empty-chat">
            <i className="fas fa-comments" />
            <h2>Welcome to ChatSphere</h2>
            <p>Select a room or start a direct message to begin chatting.</p>
          </div>
        )}
      </main>

      {/* ── NOTIFICATIONS PANEL ── */}
      {showNotifs && (
        <div className="panel glass notif-panel">
          <div className="panel-header"><h3>Notifications</h3><button onClick={() => setShowNotifs(false)}><i className="fas fa-times" /></button></div>
          {notifications.length === 0 ? <p className="empty-msg">No new notifications</p> :
            notifications.map((n, i) => (
              <div key={i} className="notif-item"><i className="fas fa-bell" /><div><p>{n.message}</p><small>{formatDistanceToNow(new Date(n.time))} ago</small></div></div>
            ))}
        </div>
      )}

      {/* ── PROFILE PANEL ── */}
      {showProfile && (
        <div className="panel glass profile-panel">
          <div className="panel-header"><h3>My Profile</h3><button onClick={() => setShowProfile(false)}><i className="fas fa-times" /></button></div>
          <form onSubmit={saveProfile}>
            <div className="profile-avatar-big">{user?.avatar || getInitials(user?.name)}</div>
            <div className="field"><label>Display Name</label><input value={profileEdit.name} onChange={e => setProfileEdit(p => ({...p, name: e.target.value}))} /></div>
            <div className="field"><label>Bio</label><textarea value={profileEdit.bio} onChange={e => setProfileEdit(p => ({...p, bio: e.target.value}))} rows={3} placeholder="About you..." /></div>
            <div className="field"><label>Avatar (emoji or letter)</label><input value={profileEdit.avatar} onChange={e => setProfileEdit(p => ({...p, avatar: e.target.value}))} maxLength={2} /></div>
            <button className="btn-primary" type="submit">Save Changes</button>
          </form>
        </div>
      )}

      {/* ── CREATE ROOM MODAL ── */}
      {showNewRoom && (
        <div className="modal-overlay" onClick={() => setShowNewRoom(false)}>
          <div className="modal glass" onClick={e => e.stopPropagation()}>
            <div className="panel-header"><h3>Create New Room</h3><button onClick={() => setShowNewRoom(false)}><i className="fas fa-times" /></button></div>
            <form onSubmit={createRoom}>
              <div className="field"><label>Room Name</label><input value={newRoom.name} onChange={e => setNewRoom(r => ({...r, name: e.target.value}))} placeholder="e.g. general" required /></div>
              <div className="field"><label>Description</label><input value={newRoom.description} onChange={e => setNewRoom(r => ({...r, description: e.target.value}))} placeholder="What's this room about?" /></div>
              <button className="btn-primary btn-full" type="submit">Create Room</button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
