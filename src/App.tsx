import { useState } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { StoreProvider } from './store';
import { ErrorBoundary } from './lib/ErrorBoundary';
import LoginView from './views/LoginView';
import RegisterView from './views/RegisterView';
import HomeView from './views/HomeView';
import SetupView from './views/SetupView';
import GameView from './views/GameView';
import RoomDetailView from './views/RoomDetailView';
import HistoryView from './views/HistoryView';
import FriendsView from './views/FriendsView';
import ProfileView from './views/ProfileView';

type ViewType = 'HOME' | 'SETUP' | 'GAME' | 'DETAIL' | 'HISTORY' | 'FRIENDS' | 'PROFILE';
type AuthView = 'LOGIN' | 'REGISTER';

const AppContent = () => {
  const { user, loading } = useAuth();
  const [currentView, setCurrentView] = useState<ViewType>('HOME');
  const [authView, setAuthView] = useState<AuthView>('LOGIN');
  const [viewingRoomId, setViewingRoomId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#f6f8f6]">
        <div className="flex flex-col items-center gap-6">
          <div className="text-5xl">🀄️</div>
          <div className="w-10 h-10 border-[3px] border-[#11d452] border-t-transparent rounded-full animate-spin" />
          <div className="text-center">
            <p className="text-slate-700 font-bold text-base">正在加载</p>
            <p className="text-slate-400 text-xs mt-1">验证登录状态...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    // 默认显示登录页，用户点击注册才切换到注册页
    if (authView === 'REGISTER') {
      return <RegisterView onNavigate={(v) => setAuthView(v as AuthView)} />;
    }
    return <LoginView onNavigate={(v) => setAuthView(v as AuthView)} />;
  }

  const handleOpenRoom = (id: string) => {
    setViewingRoomId(id);
    setCurrentView('DETAIL');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-[#11d452] selection:text-white pb-safe flex justify-center">
      <div className="w-full max-w-md bg-white min-h-screen shadow-2xl relative overflow-hidden">
        {currentView === 'HOME' && <HomeView onNavigate={setCurrentView} onOpenRoom={handleOpenRoom} />}
        {currentView === 'SETUP' && <SetupView onNavigate={setCurrentView} />}
        {currentView === 'GAME' && <GameView onNavigate={setCurrentView} onOpenRoom={handleOpenRoom} />}
        {currentView === 'DETAIL' && viewingRoomId && <RoomDetailView roomId={viewingRoomId} onNavigate={setCurrentView} />}
        {currentView === 'HISTORY' && <HistoryView onNavigate={setCurrentView} onOpenRoom={handleOpenRoom} />}
        {currentView === 'FRIENDS' && <FriendsView onNavigate={setCurrentView} />}
        {currentView === 'PROFILE' && <ProfileView onNavigate={setCurrentView} />}
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <StoreProvider>
          <AppContent />
        </StoreProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
