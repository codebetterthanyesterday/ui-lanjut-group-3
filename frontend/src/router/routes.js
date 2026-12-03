// Rute aplikasi. Semua halaman dimuat malas (lazy loading) agar bundel awal kecil.
const PublicLayout = () => import('@/layouts/PublicLayout.vue')
const AdminLayout = () => import('@/layouts/AdminLayout.vue')

export const routes = [
  {
    path: '/',
    component: PublicLayout,
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/public/HomeView.vue'),
        meta: { title: 'Beranda' },
      },
      {
        path: 'about',
        name: 'about',
        component: () => import('@/views/public/AboutView.vue'),
        meta: { title: 'Tentang', parent: 'home' },
      },
      {
        path: 'team',
        name: 'team',
        component: () => import('@/views/public/TeamView.vue'),
        meta: { title: 'Tim' },
      },
      {
        path: 'team/:slug',
        name: 'member-detail',
        component: () => import('@/views/public/MemberDetailView.vue'),
        props: true,
        meta: { title: 'Profil Anggota', parent: 'team' },
      },
      {
        path: 'projects',
        name: 'projects',
        component: () => import('@/views/public/ProjectsView.vue'),
        meta: { title: 'Proyek' },
      },
      {
        path: 'projects/:slug',
        name: 'project-detail',
        component: () => import('@/views/public/ProjectDetailView.vue'),
        props: true,
        meta: { title: 'Detail Proyek', parent: 'projects' },
      },
      {
        path: 'contact',
        name: 'contact',
        component: () => import('@/views/public/ContactView.vue'),
        meta: { title: 'Kontak' },
      },
    ],
  },
  {
    path: '/admin/login',
    name: 'admin-login',
    component: () => import('@/views/admin/LoginView.vue'),
    meta: { title: 'Masuk Admin' },
  },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'admin-dashboard',
        component: () => import('@/views/admin/DashboardView.vue'),
        meta: { title: 'Ikhtisar' },
      },
      {
        path: 'projects',
        name: 'admin-projects',
        component: () => import('@/views/admin/ProjectListView.vue'),
        meta: { title: 'Proyek' },
      },
      {
        path: 'projects/new',
        name: 'admin-project-new',
        component: () => import('@/views/admin/ProjectEditorView.vue'),
        meta: { parent: 'admin-projects', title: 'Proyek Baru' },
      },
      {
        path: 'projects/:id',
        name: 'admin-project-edit',
        component: () => import('@/views/admin/ProjectEditorView.vue'),
        props: true,
        meta: { parent: 'admin-projects', title: 'Ubah Proyek' },
      },
      {
        path: 'members',
        name: 'admin-members',
        component: () => import('@/views/admin/MemberListView.vue'),
        meta: { title: 'Anggota' },
      },
      {
        path: 'members/new',
        name: 'admin-member-new',
        component: () => import('@/views/admin/MemberEditorView.vue'),
        meta: { parent: 'admin-members', title: 'Anggota Baru' },
      },
      {
        path: 'members/:id',
        name: 'admin-member-edit',
        component: () => import('@/views/admin/MemberEditorView.vue'),
        props: true,
        meta: { parent: 'admin-members', title: 'Ubah Anggota' },
      },
      {
        path: 'messages',
        name: 'admin-messages',
        component: () => import('@/views/admin/MessagesView.vue'),
        meta: { title: 'Pesan' },
      },
      {
        path: 'media',
        name: 'admin-media',
        component: () => import('@/views/admin/MediaView.vue'),
        meta: { title: 'Media' },
      },
      {
        path: 'account',
        name: 'admin-account',
        component: () => import('@/views/admin/AccountView.vue'),
        meta: { title: 'Akun' },
      },
    ],
  },
  {
    // Catch-all: URL yang tidak dikenal menampilkan halaman 404 di dalam layout publik.
    path: '/:pathMatch(.*)*',
    component: PublicLayout,
    children: [
      {
        path: '',
        name: 'not-found',
        component: () => import('@/views/NotFoundView.vue'),
        meta: { title: 'Halaman tidak ditemukan', parent: 'home' },
      },
    ],
  },
]
