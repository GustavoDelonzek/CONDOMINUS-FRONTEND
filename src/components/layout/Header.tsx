import { LogOut } from 'lucide-react';
import { CondoSwitcher } from './CondoSwitcher';
import { useAuth } from '../../contexts/AuthContext';
import { ROLE_LABELS } from '../../lib/roles';

interface HeaderProps {
    title: string;
    /** False when the page renders its own h1 (detail pages): one h1 per page. */
    titleIsHeading?: boolean;
    onLogout?: () => void;
}

/** Admin panel header: name, role and initials come from the signed-in user (FRONT #44). */
export function Header({ title, titleIsHeading = true, onLogout }: HeaderProps) {
    const { user } = useAuth();
    const userRole = user?.isSuperAdmin ? ROLE_LABELS.super_admin : null;

    return (
        <header className="h-20 flex items-center justify-between px-10 bg-transparent border-b border-border shrink-0">
            {titleIsHeading ? (
                <h1 className="text-h1 text-foreground">{title}</h1>
            ) : (
                <p className="text-h1 text-foreground">{title}</p>
            )}

            <div className="flex items-center gap-4">
                <CondoSwitcher />
                {user && (
                    <>
                        <div className="text-right">
                            <p className="text-sm font-bold text-foreground">{user.name}</p>
                            {userRole && <p className="text-xs text-muted-foreground">{userRole}</p>}
                        </div>
                        <div className="w-10 h-10 rounded-full bg-brand/10 border border-brand/20 flex items-center justify-center text-brand font-bold text-sm">
                            {user.initials}
                        </div>
                    </>
                )}
                {onLogout && (
                    <button
                        onClick={onLogout}
                        title="Sair"
                        aria-label="Sair"
                        className="inline-flex items-center justify-center min-w-11 min-h-11 text-muted-foreground hover:text-destructive transition-colors cursor-pointer"
                    >
                        <LogOut size={18} />
                    </button>
                )}
            </div>
        </header>
    );
}
