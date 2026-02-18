import React, { useEffect, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  ConfigProvider,
  Card,
  Form,
  Input,
  Button,
  Typography,
  Alert,
  Spin,
  Layout,
  Tabs,
  Space,
  theme,
} from 'antd'
import { LogoutOutlined, WifiOutlined, MoonOutlined, SunOutlined } from '@ant-design/icons'
import { useAuthStore } from './stores/auth'
import HabitList from './components/HabitList'
import PomodoroTimer from './components/PomodoroTimer'
import { flushQueue } from './lib/offline-queue'

// Override React Native Web's overflow:hidden + define CSS colour tokens for theming.
// Ant Design's darkAlgorithm uses #141414 / #1f1f1f — we match those so surfaces align.
if (typeof document !== 'undefined') {
  const s = document.createElement('style')
  s.textContent =
    'html,body,#root{height:auto!important;overflow:visible!important}' +
    'body{background-color:var(--c-bg)}' +
    ':root{' +
      '--c-bg:#f5f7fa;' +
      '--c-surface:#ffffff;' +
      '--c-border:#f0f0f0;' +
      '--c-text:#141414;' +
      '--c-text-2:#595959;' +
      '--c-text-3:#8c8c8c;' +
      '--c-today-bg:#f0f7ff;' +
    '}' +
    '[data-theme="dark"]{' +
      '--c-bg:#141414;' +
      '--c-surface:#1f1f1f;' +
      '--c-border:#303030;' +
      '--c-text:rgba(255,255,255,0.88);' +
      '--c-text-2:rgba(255,255,255,0.55);' +
      '--c-text-3:rgba(255,255,255,0.35);' +
      '--c-today-bg:#0d2a4a;' +
    '}'
  document.head.appendChild(s)
}

// Register service worker (progressive enhancement — failures are non-fatal)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

// ─── Dark mode hook ───────────────────────────────────────────────────────────

function useDarkMode() {
  const getInitial = (): boolean => {
    try {
      const stored = localStorage.getItem('rabbit-theme')
      if (stored === 'dark') return true
      if (stored === 'light') return false
    } catch {}
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false
  }

  const [isDark, setIsDark] = useState<boolean>(getInitial)

  // Sync the data-theme attribute whenever isDark changes
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light')
  }, [isDark])

  // Follow system preference changes if the user hasn't set a manual override
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent) => {
      try {
        if (!localStorage.getItem('rabbit-theme')) setIsDark(e.matches)
      } catch {}
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const toggle = () => {
    setIsDark(prev => {
      const next = !prev
      try { localStorage.setItem('rabbit-theme', next ? 'dark' : 'light') } catch {}
      return next
    })
  }

  return { isDark, toggle }
}

// ─── Shared ───────────────────────────────────────────────────────────────────

const { Title, Text } = Typography
const { Header, Content } = Layout
const queryClient = new QueryClient()

// ─── Offline banner ───────────────────────────────────────────────────────────

const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true)
      flushQueue().then(() => queryClient.invalidateQueries())
    }
    const goOffline = () => setIsOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  if (isOnline) return null
  return (
    <div style={{
      backgroundColor: '#ff4d4f',
      color: 'white',
      textAlign: 'center',
      padding: '6px 16px',
      fontSize: 13,
      fontWeight: 500,
    }}>
      <WifiOutlined style={{ marginRight: 6 }} />
      You're offline — completions will sync when you're back
    </div>
  )
}

// ─── Auth screen ──────────────────────────────────────────────────────────────

const AuthScreen = () => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignIn, setIsSignIn] = useState(true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const { signIn, signUp } = useAuthStore()

  const handleSubmit = async () => {
    if (!email || !password) return
    setError('')
    setLoading(true)
    try {
      if (isSignIn) {
        await signIn(email, password)
      } else {
        await signUp(email, password)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'var(--c-bg)',
      padding: 16,
    }}>
      <Card style={{ width: '100%', maxWidth: 400 }} styles={{ body: { padding: 32 } }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <Title level={2} style={{ margin: 0, color: '#1677ff' }}>Rabbit</Title>
          <Text type="secondary">ADHD-Focused Habit Tracking</Text>
        </div>

        <Form layout="vertical" onFinish={handleSubmit} autoComplete="off">
          <Form.Item>
            <Input
              size="large"
              placeholder="Email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              type="email"
              autoCapitalize="none"
            />
          </Form.Item>
          <Form.Item>
            <Input.Password
              size="large"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
          </Form.Item>
          {error && <Form.Item><Alert type="error" message={error} showIcon /></Form.Item>}
          <Form.Item>
            <Button type="primary" htmlType="submit" size="large" block loading={loading}>
              {isSignIn ? 'Sign In' : 'Sign Up'}
            </Button>
          </Form.Item>
          <div style={{ textAlign: 'center' }}>
            <Button type="link" onClick={() => setIsSignIn(!isSignIn)}>
              {isSignIn ? "Don't have an account? Sign Up" : 'Already have an account? Sign In'}
            </Button>
          </div>
        </Form>
      </Card>
    </div>
  )
}

// ─── Main app ─────────────────────────────────────────────────────────────────

const MainApp = ({ isDark, toggleDark }: { isDark: boolean; toggleDark: () => void }) => {
  const { user, signOut } = useAuthStore()

  return (
    <Layout style={{ minHeight: '100vh', backgroundColor: 'var(--c-bg)' }}>
      <OfflineBanner />
      <Header style={{
        backgroundColor: 'var(--c-surface)',
        borderBottom: '1px solid var(--c-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 24px',
        position: 'sticky',
        top: 0,
        zIndex: 100,
      }}>
        <Title level={4} style={{ margin: 0, color: '#1677ff' }}>Rabbit</Title>
        <Space>
          <Text type="secondary" style={{ fontSize: 13 }}>{user?.email}</Text>
          <Button
            type="text"
            icon={isDark ? <SunOutlined /> : <MoonOutlined />}
            onClick={toggleDark}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          />
          <Button type="text" icon={<LogoutOutlined />} onClick={() => signOut()}>
            Sign out
          </Button>
        </Space>
      </Header>

      <Content>
        <Tabs
          defaultActiveKey="habits"
          centered
          size="large"
          style={{ backgroundColor: 'var(--c-surface)', borderBottom: '1px solid var(--c-border)' }}
          tabBarStyle={{ margin: 0, paddingLeft: 24 }}
          items={[
            {
              key: 'habits',
              label: 'Habits',
              children: (
                <div style={{ maxWidth: 860, margin: '0 auto', padding: '24px 16px' }}>
                  <HabitList />
                </div>
              ),
            },
            {
              key: 'pomodoro',
              label: 'Pomodoro',
              children: <PomodoroTimer />,
            },
          ]}
        />
      </Content>
    </Layout>
  )
}

// ─── App shell ────────────────────────────────────────────────────────────────

const AppContent = ({ isDark, toggleDark }: { isDark: boolean; toggleDark: () => void }) => {
  const { user, loading } = useAuthStore()

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    )
  }

  return user ? <MainApp isDark={isDark} toggleDark={toggleDark} /> : <AuthScreen />
}

export default function App() {
  const { isDark, toggle } = useDarkMode()

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: '#1677ff',
          borderRadius: 8,
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        },
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
      }}
    >
      <QueryClientProvider client={queryClient}>
        <AppContent isDark={isDark} toggleDark={toggle} />
      </QueryClientProvider>
    </ConfigProvider>
  )
}
