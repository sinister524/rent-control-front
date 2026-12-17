import { createRouter, createWebHistory } from 'vue-router';
import DashboardView from '../views/DashboardView.vue';
import CalendarView from '../views/CalendarView.vue';
import PropertiesView from '../views/PropertiesView.vue';
import MetersView from '../views/MetersView.vue';
import TenantsView from '../views/TenantsView.vue';
import PaymentsView from '../views/PaymentsView.vue';
import NotificationsView from '../views/NotificationsView.vue';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'dashboard', component: DashboardView },
    { path: '/calendar', name: 'calendar', component: CalendarView },
    { path: '/properties', name: 'properties', component: PropertiesView },
    { path: '/meters', name: 'meters', component: MetersView },
    { path: '/tenants', name: 'tenants', component: TenantsView },
    { path: '/payments', name: 'payments', component: PaymentsView },
    { path: '/notifications', name: 'notifications', component: NotificationsView },
  ],
});
