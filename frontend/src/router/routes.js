// Rute aplikasi. Semua halaman dimuat malas (lazy loading) agar bundel awal kecil.
// meta.depth/tab menentukan arah tirai, meta.wipe warna & judul tirai (lihat transition.js).
import { PAGE_KEYS } from '@/content'
const PublicLayout = () => import('@/layouts/PublicLayout.vue')
const AdminLayout = () => import('@/layouts/AdminLayout.vue')

const portal = () => import('@/views/member/PortalView.vue')
export const routes = [
  {
    path: '/member/preview/frame',
    name: 'my-frame',
    component: portal,
    meta: { requiresAuth: true, portal: true, title: 'Pratinjau profil' },
  },
  {
    path: '/member/projects/:id(\\d+)/frame',
    name: 'my-project-frame',
    component: () => import('@/views/member/MemberProjectFrame.vue'),
    props: true,
    meta: { requiresAuth: true, portal: true, title: 'Pratinjau proyek' },
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/admin/LoginView.vue'),
    meta: { title: 'Masuk' },
  },
  ...['activate/:token', 'forgot-password', 'reset-password/:token'].map((path) => ({
    path: '/' + path,
    name: path.split('/')[0],
    component: () => import('@/views/member/AccessView.vue'),
    meta: { title: 'Akses akun' },
  })),
  {
    path: '/member',
    component: () => import('@/layouts/MemberLayout.vue'),
    meta: { requiresAuth: true, portal: true },
    children: [
      {
        path: 'profile',
        name: 'my-profile',
        component: () => import('@/views/admin/MemberEditorView.vue'),
        props: { personal: true, id: 'me' },
        meta: { title: 'Profil saya' },
      },
      {
        path: 'media',
        name: 'my-media',
        component: () => import('@/views/member/MemberMediaView.vue'),
        meta: { title: 'Media saya' },
      },
      {
        path: 'projects',
        name: 'my-projects',
        component: () => import('@/views/member/MemberProjectsView.vue'),
        meta: { title: 'Proyek saya' },
      },
      {
        path: 'projects/:id(new|\\d+)',
        name: 'my-project',
        component: () => import('@/views/member/MemberProjectView.vue'),
        props: true,
        // Kunci tetap: menyimpan draf baru mengganti alamat tanpa memuat ulang editornya.
        meta: { parent: 'my-projects', title: 'Proyek', viewKey: 'my-project' },
      },
      ...Object.entries({
        '': 'Ikhtisar',
        history: 'Riwayat',
        account: 'Akun',
        preview: 'Pratinjau',
      }).map(([path, title]) => ({
        path,
        name: 'my-' + (path || 'dashboard'),
        component: portal,
        meta: { title },
      })),
    ],
  },
  {
    path: '/',
    component: PublicLayout,
    children: [
      {
        path: '',
        name: 'home',
        component: () => import('@/views/public/HomeView.vue'),
        meta: { title: 'Beranda', depth: 0, tab: 0, wipe: { tone: 'lime' } },
      },
      {
        path: 'about',
        name: 'about',
        component: () => import('@/views/public/AboutView.vue'),
        meta: { title: 'Tentang', parent: 'home', depth: 1, wipe: { tone: 'sage' } },
      },
      {
        path: 'team',
        name: 'team',
        component: () => import('@/views/public/TeamView.vue'),
        meta: { title: 'Tim', depth: 1, tab: 1, wipe: { tone: 'blue' } },
      },
      {
        path: 'team/:slug',
        name: 'member-detail',
        component: () => import('@/views/public/MemberDetailView.vue'),
        props: true,
        meta: { title: 'Profil Anggota', parent: 'team', depth: 2, wipe: { tone: 'lime' } },
      },
      {
        path: 'projects',
        name: 'projects',
        component: () => import('@/views/public/ProjectsView.vue'),
        meta: { title: 'Karya', depth: 1, tab: 2, wipe: { tone: 'sage' } },
      },
      {
        path: 'projects/:slug',
        name: 'project-detail',
        component: () => import('@/views/public/ProjectDetailView.vue'),
        props: true,
        meta: { title: 'Detail Proyek', parent: 'projects', depth: 2, wipe: { tone: 'lime' } },
      },
      {
        path: 'contact/tiket/:refCode',
        name: 'contact-ticket',
        component: () => import('@/views/public/ContactTicketView.vue'),
        props: true,
        meta: {
          title: 'Tiket Pesan',
          parent: 'contact',
          depth: 2,
          wipe: { tone: 'lime', title: 'Terkirim!' },
        },
      },
      {
        path: 'contact/:slug?',
        name: 'contact',
        component: () => import('@/views/public/ContactView.vue'),
        props: true,
        meta: { title: 'Kontak', depth: 1, tab: 3, wipe: { tone: 'lime' } },
      },
      {
        path: 'messages',
        name: 'messages',
        component: () => import('@/views/public/MessagesView.vue'),
        meta: { title: 'Pesan saya', depth: 1, tab: 4, wipe: { tone: 'blue' } },
      },
    ],
  },
  {
    path: '/admin/login',
    name: 'admin-login',
    redirect: (to) => ({ name: 'login', query: to.query }),
  },
  {
    path: '/admin',
    component: AdminLayout,
    meta: { requiresAuth: true, depth: 3 },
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
        // Kategori proyek beserta ikon (E10-07).
        path: 'categories',
        name: 'admin-categories',
        component: () => import('@/views/admin/CategoryListView.vue'),
        meta: { parent: 'admin-projects', title: 'Kategori' },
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
        path: 'trash',
        name: 'admin-trash',
        component: () => import('@/views/admin/TrashView.vue'),
        meta: { title: 'Tempat sampah' },
      },
      {
        path: 'media',
        name: 'admin-media',
        component: () => import('@/views/admin/MediaView.vue'),
        meta: { title: 'Media' },
      },
      {
        path: 'pages',
        name: 'admin-pages',
        component: () => import('@/views/admin/PageListView.vue'),
        meta: { title: 'Tampilan situs' },
      },
      {
        // Hanya kunci halaman yang dikenal; selain itu jatuh ke halaman 404.
        path: `pages/:key(${PAGE_KEYS.join('|')})`,
        name: 'admin-page-edit',
        component: () => import('@/views/admin/PageEditorView.vue'),
        props: (route) => ({ pageKey: route.params.key }),
        meta: { parent: 'admin-pages', title: 'Ubah Halaman' },
      },
      {
        path: 'settings',
        name: 'admin-settings',
        // Pengaturan situs lama (E2-08) kini bagian dari Tampilan situs > Global (E9-12).
        redirect: { name: 'admin-page-edit', params: { key: 'global' } },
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
        meta: {
          title: 'Halaman tidak ditemukan',
          parent: 'home',
          depth: 1,
          wipe: { tone: 'lime', title: '404' },
        },
      },
    ],
  },
]
