export const CONTACT = {
  phone: '097 3987939',
  phoneDisplay: '097 398 7939',
  phoneHref: 'tel:0973987939',
  zaloHref: 'https://zalo.me/0973987939',
  address: '244/33/32 Phú Lợi, Thủ Dầu Một',
  facebook: 'Thức Nguyễn',
  mapEmbed: 'https://maps.google.com/maps?q=10.9815319%2C106.6772601&z=17&output=embed',
  mapDirections: 'https://www.google.com/maps/dir/?api=1&destination=10.9815319%2C106.6772601',
};

export const ROUTES = {
  home: '/',
  courses: '/khoa-hoc',
  kids: '/khoa-hoc/tin-hoc-thieu-nhi',
  cert: '/khoa-hoc/luyen-thi-chung-chi',
  office: '/khoa-hoc/tin-hoc-van-phong',
  schedule: '/lich-thi',
  contact: '/lien-he',
  student: '/hoc-vien',
  register: '/dang-ky',
  forgot: '/quen-mat-khau',
  reset: '/dat-lai-mat-khau',
  verify: '/xac-thuc-email',
  // Trang tĩnh (ứng dụng luyện gõ đã build sẵn, nằm trong public/)
  typing: '/luyen-go.html',
};

// Mục tài liệu của từng khóa trên trang khóa học (mã khóa từ /api/learning/{code}).
export const COURSE_MATERIAL_LINKS = {
  basic: `${ROUTES.cert}#cntt-co-ban`,
  advanced: `${ROUTES.cert}#cntt-nang-cao`,
  office: `${ROUTES.office}#tai-lieu`,
};

export const COURSES = [
  { key: 'kids', path: ROUTES.kids, title: 'Tin học thiếu nhi' },
  { key: 'cert', path: ROUTES.cert, title: 'Luyện thi chứng chỉ CNTT' },
  { key: 'office', path: ROUTES.office, title: 'Tin học văn phòng' },
];
