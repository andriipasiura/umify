'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { UmifyLogo } from '@/components/icons/umify-logo';
import { UmifyMark } from '@/components/icons/umify-mark';
import { NavUser } from '@/components/nav-user';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { TooltipProvider } from '@/components/ui/tooltip';
import { DASHBOARD_NAV_ITEMS, type DashboardNavItem } from '@/lib/constants/navigation';

type NavUserData = {
  name: string;
  email: string;
  image: string | null;
};

type AppSidebarProps = {
  user: NavUserData;
  signOutAction: () => Promise<void>;
  items?: readonly DashboardNavItem[];
  className?: string;
};

const isItemActive = (pathname: string, href: string) =>
  href === '/'
    ? pathname === '/' || pathname.startsWith('/diagrams/')
    : pathname === href || pathname.startsWith(`${href}/`);

export const AppSidebar = ({
  user,
  signOutAction,
  items = DASHBOARD_NAV_ITEMS,
  className,
}: AppSidebarProps) => {
  const pathname = usePathname();
  const { isMobile, setOpenMobile } = useSidebar();

  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <TooltipProvider>
      <Sidebar collapsible="icon" className={className} variant="inset">
        <SidebarHeader>
          <div className="flex h-12 items-center px-1.5">
            <UmifyLogo className="h-6.5 group-data-[collapsible=icon]:hidden" />
            <UmifyMark className="hidden h-6.5 group-data-[collapsible=icon]:block" />
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              {items.map(({ icon: Icon, ...item }) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isItemActive(pathname, item.href)}
                    tooltip={item.label}
                  >
                    <Link href={item.href} onClick={closeOnMobile}>
                      <Icon />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <SidebarMenu>
            <SidebarMenuItem>
              <NavUser user={user} onSignOut={signOutAction} />
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
    </TooltipProvider>
  );
};
