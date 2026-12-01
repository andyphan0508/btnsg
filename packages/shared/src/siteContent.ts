/**
 * Nội dung trang landing chỉnh được từ dashboard (màn hình "Website").
 *
 * Mỗi mục (section) = một dòng trong bảng site_content (key → value jsonb). Mục nào chưa lưu
 * thì landing dùng giá trị mặc định khai báo ngay trong mục đó. Dashboard dựng form từ chính
 * danh sách này, nên thêm một ô chỉnh = thêm một dòng `field(...)` + đọc nó ở component landing.
 *
 * Ô kiểu "rich": *chữ* → nhấn màu nắng / in nghiêng; {anh} → viên ảnh nhóm; {logo} → logo tròn.
 */

export type SiteFieldType = 'text' | 'textarea' | 'rich' | 'url' | 'image' | 'tag' | 'lines' | 'checkbox' | 'select';

export type SiteOption = { value: string; label: string };

export type SiteField = {
  name: string;
  label: string;
  type: SiteFieldType;
  options?: SiteOption[];
  hint?: string;
  /** Trường ảnh: khoá tỉ lệ cắt (rộng/cao), VD 3/4 cho ảnh chân dung. */
  aspect?: number;
};

export type SiteRecord = Record<string, unknown>;

export type SiteSection = {
  key: string;
  label: string;
  hint?: string;
  fields: SiteField[];
  /** Có → giá trị là danh sách các mục cùng cấu trúc `fields`. */
  list?: { itemLabel: string; titleField: string };
  defaults: SiteRecord | SiteRecord[];
};

export type SitePage = {
  id: string;
  label: string;
  /** Đường dẫn trên landing — khung xem trước mở đúng trang này. */
  path: string;
  sections: SiteSection[];
};

export type SiteContent = Record<string, SiteRecord | SiteRecord[]>;

const field = (name: string, label: string, type: SiteFieldType = 'text', extra: Partial<SiteField> = {}): SiteField => ({
  name,
  label,
  type,
  ...extra,
});

/** Icon dùng chung cho mọi danh sách (landing ánh xạ key → icon trong src/lib/icons.js). */
export const SITE_ICON_OPTIONS: SiteOption[] = [
  { value: 'church', label: 'Nhà thờ' },
  { value: 'book', label: 'Kinh Thánh' },
  { value: 'books', label: 'Sách' },
  { value: 'pray', label: 'Cầu nguyện' },
  { value: 'music', label: 'Âm nhạc' },
  { value: 'visit', label: 'Bắt tay / thăm viếng' },
  { value: 'flame', label: 'Ngọn lửa' },
  { value: 'megaphone', label: 'Loa / truyền giảng' },
  { value: 'heart', label: 'Bàn tay trái tim' },
  { value: 'compass', label: 'La bàn' },
  { value: 'training', label: 'Mũ tốt nghiệp' },
  { value: 'friends', label: 'Nhóm người' },
  { value: 'home', label: 'Tòa nhà' },
  { value: 'calendar', label: 'Lịch' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'web', label: 'Website' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Điện thoại' },
];

export const SITE_TONE_OPTIONS: SiteOption[] = [
  { value: 'sun', label: 'Cam nắng' },
  { value: 'indigo', label: 'Chàm' },
  { value: 'rose', label: 'Hồng' },
  { value: 'violet', label: 'Tím' },
  { value: 'amber', label: 'Vàng hổ phách' },
];

export const SITE_LINK_OPTIONS: SiteOption[] = [
  { value: '/sinh-hoat', label: 'Trang Sinh hoạt (/sinh-hoat)' },
  { value: '/muc-vu', label: 'Trang Mục vụ (/muc-vu)' },
  { value: '/bai-giang', label: 'Trang Bài giảng (/bai-giang)' },
  { value: '/tinh-nguyen', label: 'Trang Tĩnh nguyện (/tinh-nguyen)' },
  { value: '/video', label: 'Thư viện Video (/video)' },
  { value: '/tin-tuc', label: 'Tin tức & Chia sẻ (/tin-tuc)' },
  { value: '/thu-vien', label: 'Thư viện ảnh (/thu-vien)' },
  { value: '/chu-de', label: 'Chủ đề năm (/chu-de)' },
  { value: '/gioi-thieu', label: 'Giới thiệu (/gioi-thieu)' },
  { value: '/lien-he', label: 'Liên hệ (/lien-he)' },
  { value: '/dang-hien', label: 'Dâng hiến (/dang-hien)' },
];

export const SITE_HERO_THEME_OPTIONS: SiteOption[] = [
  { value: 'split', label: '2 cột chuẩn (Chữ trái · Ảnh phải)' },
  { value: 'cover', label: 'Ảnh bìa toàn khung (Full Cover)' },
  { value: 'centered', label: 'Tạp chí căn giữa (Editorial Center)' },
  { value: 'warm', label: 'Nền nâu ấm nổi bật (Warm Dark)' },
  { value: 'minimal', label: 'Tối giản gọn (Minimal Banner)' },
];

const RICH_HINT = 'Mẹo: viết *chữ* để tô màu nhấn · gõ {anh} để chèn ảnh nhóm tròn · gõ {logo} để chèn logo';
const icon = () => field('icon', 'Icon', 'select', { options: SITE_ICON_OPTIONS });
const pageHero = (title: string, lead: string) => ({
  pageTitle: title,
  pageLead: lead,
  pageImage: '',
  pageHeroTheme: 'split',
});
/** Ảnh riêng của thẻ + tag để lấy ảnh Khoảnh khắc — landing ưu tiên ảnh riêng, rồi ảnh mới nhất có tag. */
const cardImageFields = () => [
  field('image', 'Ảnh thẻ (tải lên hoặc dán link)', 'image'),
  field('tag', 'Hoặc lấy ảnh Khoảnh khắc có tag', 'tag', { hint: 'Ảnh mới nhất mang tag này sẽ hiện trên thẻ.' }),
];
const withCardImage = (items: SiteRecord[]) => items.map((item) => ({ ...item, image: '', tag: '' }));
const withActivityDetail = (items: SiteRecord[]) =>
  withCardImage(items).map((item) => ({
    ...item,
    slug: '',
    place: '',
    leader: '',
    detail: '',
    prayerQuote: '',
    prayerQuoteRef: '',
    prayerTeam: [],
    prayerMembers: [],
    postTag: '',
    galleryTags: [],
  }));
const photoTagField = () =>
  field('photoTag', 'Dải ảnh cuối trang: chỉ lấy ảnh có tag', 'tag', { hint: 'Để trống = ảnh bất kỳ trong thư viện.' });

const pageHeroFields = () => [
  field('pageTitle', 'Tiêu đề đầu trang'),
  field('pageLead', 'Mô tả đầu trang', 'textarea'),
  field('pageImage', 'Ảnh bìa đầu trang (thay đổi & crop)', 'image'),
  field('pageHeroTheme', 'Kiểu phần đầu trang', 'select', { options: SITE_HERO_THEME_OPTIONS }),
];

export const SITE_PAGES: SitePage[] = [
  {
    id: 'general',
    label: 'Thông tin chung',
    path: '/lien-he',
    sections: [
      {
        key: 'general',
        label: 'Tên Ban & hiển thị trên Google',
        fields: [
          field('brand', 'Tên Ban'),
          field('brandCity', 'Thành phố (chữ nghiêng cạnh tên)'),
          field('orgLine', 'Dòng tên Hội Thánh (menu mobile)'),
          field('mission', 'Khẩu hiệu sứ mệnh'),
          field('meeting', 'Giờ nhóm chính', 'text', { hint: 'Hiện ở trang chủ, chân trang, lời mời cuối trang' }),
          field('email', 'Email nhận lời nhắn'),
          field('facebook', 'Link Fanpage Facebook', 'url'),
          field('footerAbout', 'Giới thiệu ở chân trang', 'textarea'),
          field('seoTitle', 'Tiêu đề trên tab trình duyệt và Google'),
          field('seoDescription', 'Đoạn mô tả hiện dưới tiêu đề trên Google', 'textarea'),
        ],
        defaults: {
          brand: 'Ban Thanh Niên',
          brandCity: 'Sài Gòn',
          orgLine: 'HTTL Việt Nam · Chi Hội Sài Gòn',
          mission: 'TẤT CẢ VÌ NGƯỜI CHƯA ĐƯỢC CỨU',
          meeting: 'Chúa Nhật · 14:30',
          email: 'banthanhniensaigon@gmail.com',
          facebook: 'https://www.facebook.com/banthanhnienhttlsaigon',
          footerAbout:
            'Ban Thanh Niên — Hội Thánh Tin Lành Việt Nam, Chi Hội Sài Gòn. Đồng hành cùng người trẻ thành phố từ năm 1942.',
          seoTitle: 'Ban Thanh Niên — HTTL Sài Gòn',
          seoDescription:
            'Ban Thanh Niên — Hội Thánh Tin Lành Việt Nam, Chi Hội Sài Gòn. Nơi người trẻ gặp gỡ Chúa, gắn kết cộng đồng và sống cho điều cao đẹp.',
        },
      },
      {
        key: 'church',
        label: 'Địa điểm & bản đồ',
        fields: [
          field('name', 'Tên nhà thờ'),
          field('address', 'Địa chỉ nhà thờ'),
          field('room', 'Phòng sinh hoạt của Ban'),
          field('mapQuery', 'Địa chỉ tìm trên Google Maps', 'text', { hint: 'Dùng cho bản đồ nhúng và nút "Chỉ đường"' }),
        ],
        defaults: {
          name: 'Nhà thờ Tin Lành Sài Gòn',
          address: '155 Trần Hưng Đạo, Phường Cầu Ông Lãnh, TP. Hồ Chí Minh',
          room: 'Lầu 2, số 161 Đề Thám, Phường Cầu Ông Lãnh, TP. Hồ Chí Minh',
          mapQuery: 'Hội Thánh Tin Lành Việt Nam Chi Hội Sài Gòn, 155 Trần Hưng Đạo, Quận 1, TP. Hồ Chí Minh',
        },
      },
      {
        key: 'links',
        label: 'Kênh mạng xã hội',
        list: { itemLabel: 'kênh', titleField: 'short' },
        fields: [
          field('short', 'Tên ngắn (chân trang)'),
          field('label', 'Tên đầy đủ (trang Liên hệ)'),
          field('href', 'Đường dẫn', 'url'),
          icon(),
        ],
        defaults: [
          {
            href: 'https://www.facebook.com/banthanhnienhttlsaigon',
            label: 'Facebook — Ban Thanh Niên HTTL Sài Gòn',
            short: 'Facebook',
            icon: 'facebook',
          },
          { href: 'https://httlsaigon.org', label: 'Website Hội Thánh — httlsaigon.org', short: 'httlsaigon.org', icon: 'web' },
          {
            href: 'https://www.youtube.com/@BanThanhnienSaiGon',
            label: 'YouTube Ban Thanh Niên',
            short: 'YouTube',
            icon: 'youtube',
          },
        ],
      },
    ],
  },
  {
    id: 'home',
    label: 'Trang chủ',
    path: '/',
    sections: [
      {
        key: 'hero',
        label: 'Phần đầu trang chủ',
        fields: [
          field('org', 'Dòng nhỏ phía trên tiêu đề'),
          field('line1', 'Tiêu đề — dòng 1', 'rich', { hint: RICH_HINT }),
          field('line2', 'Tiêu đề — dòng 2', 'rich', { hint: RICH_HINT }),
          field('lead', 'Đoạn mô tả', 'textarea'),
          field('ctaPrimary', 'Nút chính (→ Sinh hoạt)'),
          field('ctaSecondary', 'Nút phụ (→ Giới thiệu)'),
          field('image', 'Ảnh nhóm', 'image', {
            hint: 'Dán link ảnh Google Drive hoặc https://… — để trống dùng ảnh mặc định. Ảnh này cũng dùng cho {anh}.',
          }),
          field('imageAlt', 'Mô tả ảnh (đọc cho người khiếm thị, giúp Google hiểu ảnh)'),
          field('heroTheme', 'Kiểu phần đầu trang chủ', 'select', { options: SITE_HERO_THEME_OPTIONS }),
        ],
        defaults: {
          org: 'Ban Thanh Niên · Hội Thánh Tin Lành Sài Gòn',
          line1: 'Gặp Chúa, gặp nhau {anh}',
          line2: 'và cùng *tỏa sáng.*',
          lead: 'Nơi người trẻ Sài Gòn cùng thờ phượng, học Lời Chúa và sống cho điều cao đẹp. Hẹn bạn mỗi chiều Chúa Nhật lúc 14:30.',
          ctaPrimary: 'Tham gia Chúa Nhật này',
          ctaSecondary: 'Câu chuyện của chúng mình',
          image: '',
          imageAlt: 'Các bạn trẻ Ban Thanh Niên vẫy tay chào trong buổi nhóm Giáng Sinh',
          heroTheme: 'split',
        },
      },
      {
        key: 'marquee',
        label: 'Băng chữ chạy',
        fields: [
          field('row1', 'Hàng kính (mỗi dòng một cụm)', 'lines'),
          field('row2', 'Hàng màu nắng (mỗi dòng một cụm)', 'lines'),
        ],
        defaults: {
          row1: ['Thờ phượng', 'Lời Chúa', 'Tình thân', 'Âm nhạc', 'Truyền giảng', 'Phục vụ'],
          row2: ['Tất cả vì người chưa được cứu', 'Chúa Nhật · 14:30', 'Từ 1942', '161 Đề Thám, Q.1', 'Môn Đồ Chúa Cứu Thế'],
        },
      },
      {
        key: 'home',
        label: 'Các khối nội dung',
        fields: [
          field('manifesto', 'Tuyên ngôn (sáng dần khi cuộn)', 'rich', { hint: RICH_HINT }),
          field('manifestoLink', 'Chữ liên kết dưới tuyên ngôn'),
          field('bentoTitle', 'Lưới ô — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('bentoLead', 'Lưới ô — mô tả', 'textarea'),
          field('bentoScheduleNote', 'Ô Lịch sinh hoạt — ghi chú'),
          field('bentoNews', 'Ô Tin tức — mô tả'),
          field('bentoGalleryTitle', 'Ô Thư viện ảnh — tiêu đề'),
          field('bentoGalleryNote', 'Ô Thư viện ảnh — ghi chú'),
          field('ministriesTitle', 'Mục vụ — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('ministriesLead', 'Mục vụ — mô tả', 'textarea'),
          field('scheduleTitle', 'Lịch tuần — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('scheduleLead', 'Lịch tuần — mô tả', 'textarea'),
          field('ringTitle', 'Vòng ảnh 3D — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('ringCaption', 'Vòng ảnh 3D — chú thích'),
          field('ctaTitle', 'Lời mời cuối trang', 'rich', { hint: RICH_HINT }),
        ],
        defaults: {
          manifesto:
            'Ban Thanh Niên {logo} là mái nhà của những người trẻ cùng *thờ phượng Chúa,* học Lời Ngài, nâng đỡ nhau và phục vụ qua âm nhạc, truyền giảng, công tác xã hội, với một sứ mệnh: *tất cả vì người chưa được cứu.*',
          manifestoLink: 'Đọc câu chuyện hơn 80 năm',
          bentoTitle: 'Một nơi để bạn *thuộc về*',
          bentoLead:
            'Từ câu Kinh Thánh định hướng cả năm đến những buổi nhóm mỗi tuần — đây là nhịp sống của Ban Thanh Niên.',
          bentoScheduleNote: 'Nhóm thờ phượng tại Lầu 2, số 161 Đề Thám, Quận 1.',
          bentoNews: 'Thông báo & bài viết mới',
          bentoGalleryTitle: 'Thư viện ảnh',
          bentoGalleryNote: 'Những khoảnh khắc thờ phượng, nhóm lại và phục vụ.',
          ministriesTitle: 'Được gây dựng để *đi ra*',
          ministriesLead:
            'Sáu mảng mục vụ giúp người trẻ trưởng thành trong đức tin, gắn kết tình thân và mang Tin Lành đến cho thành phố.',
          scheduleTitle: 'Nhịp sinh hoạt *mỗi tuần*',
          scheduleLead: 'Lần đầu đến? Hãy bắt đầu với buổi thờ phượng chiều Chúa Nhật — luôn có người chào đón bạn.',
          ringTitle: 'Những ngày *có nhau*',
          ringCaption: 'Ảnh từ các buổi thờ phượng, sinh hoạt và phục vụ của Ban.',
          ctaTitle: 'Hẹn gặp bạn {anh} Chúa Nhật này.',
        },
      },
    ],
  },
  {
    id: 'about',
    label: 'Giới thiệu',
    path: '/gioi-thieu',
    sections: [
      {
        key: 'about',
        label: 'Nội dung trang',
        fields: [
          ...pageHeroFields(),
          field('storyTitle', 'Câu chuyện — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('storyLead', 'Câu chuyện — mở đầu', 'textarea'),
          field('story', 'Câu chuyện — đoạn sáng dần khi cuộn', 'rich', { hint: RICH_HINT }),
          field('timelineTitle', 'Dòng thời gian — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('boardTitle', 'Ban Điều Hành — tiêu đề', 'rich', { hint: RICH_HINT }),
          field('boardLead', 'Ban Điều Hành — mô tả', 'textarea'),
          field('photoTitle', 'Tiêu đề dải ảnh cuối trang'),
          photoTagField(),
        ],
        defaults: {
          ...pageHero(
            'Giới thiệu Ban Thanh Niên',
            'Hành trình từ Ca đoàn 3 đến Ban Thanh Niên hôm nay — hơn 80 năm cùng người trẻ Sài Gòn.',
          ),
          storyTitle: 'Mái nhà cho nhiều thế hệ *bạn trẻ*',
          storyLead:
            'Ban Thanh Niên là một ban ngành của Hội Thánh Tin Lành Việt Nam – Chi Hội Sài Gòn, Hội Thánh được thành lập năm 1920 — một trong những Hội Thánh Tin Lành đầu tiên tại Sài Gòn.',
          story:
            'Ban được hình thành từ những năm đầu khi Hội Thánh mới thành lập, và chính thức trở thành một ban ngành trong tổ chức của Hội Thánh vào khoảng *năm 1942–1944,* sau Đại Hội Đồng Tổng Liên Hội năm 1942. Ban quy tụ các bạn trẻ cùng nhau thờ phượng Chúa, học Lời Chúa, gây dựng đời sống thuộc linh, phục vụ qua âm nhạc và chung tay trong công tác *truyền giảng, thiện nguyện xã hội.*',
          timelineTitle: 'Tên gọi qua *các thời kỳ*',
          boardTitle: 'Ban Điều Hành *đương nhiệm*',
          boardLead:
            'Những người trẻ tận tụy gánh vác các tiểu ban và công việc nhà Chúa, cùng gây dựng một cộng đồng vững mạnh.',
          photoTitle: 'Chúng mình trong những buổi nhóm',
          photoTag: '',
        },
      },
      {
        key: 'stats',
        label: 'Con số nổi bật',
        list: { itemLabel: 'con số', titleField: 'label' },
        fields: [field('num', 'Con số (chỉ chữ số)'), field('label', 'Ý nghĩa')],
        defaults: [
          { num: '200', label: 'ban viên có tên trong danh sách' },
          { num: '60', label: 'ban viên sinh hoạt thường xuyên' },
          { num: '11', label: 'thành viên Ban Điều Hành (từ 2004)' },
        ],
      },
      {
        key: 'nameTimeline',
        label: 'Tên gọi qua các thời kỳ',
        list: { itemLabel: 'thời kỳ', titleField: 'name' },
        fields: [
          field('era', 'Giai đoạn'),
          field('name', 'Tên gọi'),
          field('note', 'Ghi chú', 'textarea'),
          field('current', 'Là tên hiện tại', 'checkbox'),
        ],
        defaults: [
          { era: '1975 – 1983', name: 'Ca đoàn 3', note: 'Khởi đầu từ tiếng hát — phục vụ Chúa qua âm nhạc.', current: false },
          {
            era: '1983 – 2002',
            name: 'Ban Hát Lễ 3',
            note: 'Tiếp nối di sản ca hát trong sự thờ phượng của Hội Thánh.',
            current: false,
          },
          {
            era: '2003 – nay',
            name: 'Ban Thanh Niên',
            note: 'Từ đầu thập niên 1990, Hội Đồng thường niên bầu chọn Ban Điều Hành; từ 2004 duy trì 11 thành viên.',
            current: true,
          },
        ],
      },
      {
        key: 'board',
        label: 'Ban Điều Hành',
        hint: 'Người đầu danh sách được hiển thị to nhất (Trưởng Ban).',
        list: { itemLabel: 'thành viên', titleField: 'name' },
        fields: [field('name', 'Họ tên'), field('role', 'Chức vụ'), field('duties', 'Nhiệm vụ (mỗi dòng một nhiệm vụ)', 'lines'),
          field('photo', 'Ảnh chân dung (dọc 3:4)', 'image', {
            hint: 'Ảnh dọc, khuôn mặt ở 1/3 trên. Bấm tải ảnh để cắt đúng khung 3:4.',
            aspect: 3 / 4,
          }),
        ],
        defaults: [
          { name: 'Hoàng Nguyễn Phương Uyên', role: 'Trưởng Ban', duties: ['Ủy viên Linh vụ', 'Ủy viên Nhóm nhỏ'], photo: '' },
          { name: 'Trần Nhật Kỳ', role: 'Phó Ban', duties: ['Ủy viên Công tác Xã hội', 'Quản lý Nhà sinh viên'], photo: '' },
          { name: 'Trương Thị Thanh Ngân', role: 'Thư ký', duties: ['Ủy viên Đố Kinh Thánh'], photo: '' },
          { name: 'Nguyễn Đặng Thiên Kim', role: 'Thủ quỹ', duties: ['Hậu cần'], photo: '' },
          { name: 'Nguyễn Văn Tới', role: 'Ủy viên Du lịch – Dã ngoại', duties: ['Ủy viên Giữ xe'], photo: '' },
          { name: 'Huỳnh Nguyên Bảo', role: 'Ủy viên Kỹ thuật', duties: ['Ủy viên Thăm viếng – Chăm sóc'], photo: '' },
          { name: 'Bùi Tuấn Anh', role: 'Nhóm trưởng', duties: ['Ủy viên Truyền giảng'], photo: '' },
          { name: 'Phan An Duy', role: 'Nhóm trưởng', duties: ['Quản lý Tài sản'], photo: '' },
          { name: 'Dương Thảo Nhi', role: 'Nhóm trưởng', duties: ['Ủy viên Sinh hoạt'], photo: '' },
          { name: 'Nguyễn Anh Thư', role: 'Nhóm trưởng', duties: ['Ủy viên Cầu nguyện'], photo: '' },
          { name: 'Trần Thảo Anh', role: 'Ủy viên Âm nhạc', duties: ['Ủy viên Truyền thông'], photo: '' },
        ],
      },
    ],
  },
  {
    id: 'theme',
    label: 'Chủ đề năm',
    path: '/chu-de',
    sections: [
      {
        key: 'themeYear',
        label: 'Chủ đề năm',
        hint: 'Cũng hiện ở ô lớn trên trang chủ.',
        fields: [
          field('eyebrow', 'Nhãn (vd: Chủ đề năm 2026)'),
          field('title', 'Chủ đề'),
          field('verse', 'Câu gốc (đầy đủ)', 'textarea'),
          field('excerpt', 'Câu gốc rút gọn (ô trang chủ)', 'textarea'),
          field('ref', 'Trích dẫn (vd: II Ti-mô-thê 3:14-15)'),
          field('song', 'Bài hát khẩu hiệu'),
          field('songAuthor', 'Tác giả / Nguồn bài hát'),
          field('songLyrics', 'Lời bài hát (hiển thị trong popup)', 'textarea'),
          field('songSheetUrl', 'Sheet nhạc (URL ảnh / PDF / Google Drive)', 'image'),
          field('songAudioUrl', 'Link nghe / YouTube bài hát (tùy chọn)', 'url'),
          field('note', 'Ghi chú cuối', 'textarea'),
          ...pageHeroFields(),
          field('photoTitle', 'Tiêu đề dải ảnh cuối trang'),
          photoTagField(),
        ],
        defaults: {
          eyebrow: 'Chủ đề năm 2026',
          title: 'Môn Đồ Chúa Cứu Thế',
          verse:
            'Về phần con, hãy đứng vững trong những điều con đã học và tin quyết, vì biết mình đã học những điều đó với ai, và từ khi thơ ấu con đã biết Kinh Thánh vốn có thể khiến con khôn ngoan để được cứu bởi đức tin trong Đấng Christ Jêsus.',
          excerpt: 'Về phần con, hãy đứng vững trong những điều con đã học và tin quyết…',
          ref: 'II Ti-mô-thê 3:14-15',
          song: 'TC 271 — Ngài Dìu Dắt Tôi',
          songAuthor: 'Thánh Ca 271',
          songLyrics:
            '1. Trọn cuộc đời con nay xin dâng Chúa,\nDầu đường đời qua bao chông gai vây quanh.\nTừng bước chân Ngài hằng luôn dìu dắt,\nLòng vững tin theo Ngài suốt hành trình.\n\n(Bạn có thể cập nhật đầy đủ lời bài hát & tải lên sheet nhạc trong Dashboard → Trình điều chỉnh → Chủ đề năm & Bài hát).',
          songSheetUrl: '',
          songAudioUrl: '',
          note: 'Mỗi năm, Ban Thanh Niên chọn một chủ đề gắn với một câu Kinh Thánh gốc và một bài hát khẩu hiệu để định hướng sinh hoạt cùng nhau trong năm.',
          ...pageHero(
            'Chủ đề năm',
            'Mỗi năm, Ban Thanh Niên chọn một chủ đề gắn với câu Kinh Thánh gốc và một bài hát khẩu hiệu.',
          ),
          photoTitle: 'Sống chủ đề năm cùng nhau',
          photoTag: '',
        },
      },
    ],
  },
  {
    id: 'activities',
    label: 'Sinh hoạt',
    path: '/sinh-hoat',
    sections: [
      {
        key: 'activities',
        label: 'Nội dung trang',
        fields: [
          ...pageHeroFields(),
          field('committeesTitle', 'Tiêu đề khối tiểu ban'),
          field('photoTitle', 'Tiêu đề dải ảnh cuối trang'),
          photoTagField(),
        ],
        defaults: {
          ...pageHero(
            'Lịch sinh hoạt',
            'Nhóm thờ phượng chiều Chúa Nhật 14:30 — bạn có thể đến bất cứ lúc nào, luôn có người chào đón.',
          ),
          committeesTitle: 'Các tiểu ban công tác',
          photoTitle: 'Không khí các buổi nhóm',
          photoTag: '',
        },
      },
      {
        key: 'schedule',
        label: 'Lịch tuần',
        hint: 'Các ngày có trong lịch được thắp sáng ở ô "Lịch sinh hoạt" trang chủ (ghi đúng "Thứ Hai" … "Chúa Nhật").',
        list: { itemLabel: 'buổi', titleField: 'what' },
        fields: [
          field('day', 'Ngày'),
          field('time', 'Giờ'),
          field('what', 'Hoạt động'),
          field('note', 'Ghi chú'),
          field('main', 'Là buổi nhóm chính', 'checkbox'),
          icon(),
          field('tone', 'Màu thẻ', 'select', { options: SITE_TONE_OPTIONS }),
          field('link', 'Trang liên quan (nút trên trang chi tiết, vd: /bai-giang)'),
          field('slug', 'Đường dẫn trang chi tiết', 'text', {
            hint: 'Để trống = tự tạo từ tên hoạt động (VD "Học Kinh Thánh" → /sinh-hoat/hoc-kinh-thanh).',
          }),
          field('place', 'Địa điểm'),
          field('leader', 'Người phụ trách / liên hệ'),
          field('detail', 'Giới thiệu chi tiết (trang riêng của hoạt động)', 'rich'),
          // Phần thêm trên trang riêng (để trống = không hiện). VD Thăm viếng: nan đề, bài đăng, album ảnh.
          field('prayerQuote', 'Câu Kinh Thánh / lời nhắn chung cho nan đề', 'textarea'),
          field('prayerQuoteRef', 'Nguồn câu trích (VD Gia-cơ 5:16)'),
          field('prayerTeam', 'Nan đề của Ban Thanh Niên (mỗi dòng một nan đề)', 'lines'),
          field('prayerMembers', 'Nan đề chung của các bạn (mỗi dòng một nan đề)', 'lines', {
            hint: 'Trang web công khai — chỉ ghi tên / chi tiết riêng khi người đó đã đồng ý.',
          }),
          field('postTag', 'Bài đăng: hiện bài Tin tức / Tĩnh nguyện có tag', 'tag'),
          field('galleryTags', 'Album ảnh: mỗi dòng một tag Khoảnh khắc (VD Chăm sóc, Thăm viếng Tết)', 'lines'),
          ...cardImageFields(),
        ],
        defaults: withActivityDetail([
          {
            day: 'Chúa Nhật',
            time: '14:30',
            what: 'Nhóm thờ phượng Chúa',
            note: 'Buổi nhóm chính trong tuần — dành cho mọi bạn trẻ.',
            main: true,
            icon: 'church',
            tone: 'sun',
            link: '/sinh-hoat',
          },
          { day: 'Thứ Ba', time: '19:00', what: 'Học Kinh Thánh', note: 'Cùng đào sâu Lời Chúa giữa tuần.', main: false, icon: 'book', tone: 'indigo', link: '/bai-giang' },
          { day: 'Thứ Năm', time: 'Buổi tối', what: 'Thăm viếng', note: 'Tuần thứ 2 và thứ 3 mỗi tháng.', main: false, icon: 'visit', tone: 'rose', link: '/muc-vu' },
          {
            day: 'Thứ Bảy',
            time: '18:30',
            what: 'Ban Điều Hành cầu nguyện',
            note: 'Cầu thay cho công việc của Ban.',
            main: false,
            icon: 'pray',
            tone: 'violet',
            link: '/gioi-thieu',
          },
          { day: 'Thứ Bảy', time: '19:30', what: 'Tập hát', note: 'Chuẩn bị tôn vinh Chúa cho Chúa Nhật.', main: false, icon: 'music', tone: 'amber', link: '/video' },
        ]),
      },
      {
        key: 'subCommittees',
        label: 'Các tiểu ban',
        list: { itemLabel: 'tiểu ban', titleField: 'title' },
        fields: [field('title', 'Tên (vd: Tiểu ban: Thăm viếng)'), field('desc', 'Mô tả', 'textarea'), icon()],
        defaults: [
          {
            title: 'Tiểu ban: Nhóm trưởng',
            desc: 'Phụ trách các nhóm nhỏ trong Ban Thanh Niên — kèm cặp, cầu nguyện và chăm sóc thuộc linh cho từng ban viên theo nhóm.',
            icon: 'friends',
          },
          {
            title: 'Tiểu ban: Truyền giảng',
            desc: 'Tổ chức các chương trình truyền giảng, chia sẻ Tin Lành cho bạn trẻ chưa tin Chúa — trọng tâm sứ mệnh của Ban.',
            icon: 'megaphone',
          },
          {
            title: 'Tiểu ban: Thăm viếng',
            desc: 'Thăm hỏi, cầu nguyện và chăm sóc ban viên lúc đau ốm, khó khăn, hoặc mới đến sinh hoạt cùng Ban.',
            icon: 'visit',
          },
          {
            title: 'Tiểu ban: Âm nhạc – Ca hát – Ban đàn',
            desc: 'Tập hát và chuẩn bị chương trình tôn vinh Chúa mỗi Chúa Nhật; ban đàn đệm nhạc cho các buổi nhóm trong tuần.',
            icon: 'music',
          },
        ],
      },
    ],
  },
  {
    id: 'ministry',
    label: 'Mục vụ',
    path: '/muc-vu',
    sections: [
      {
        key: 'ministryPage',
        label: 'Nội dung trang',
        fields: [
          ...pageHeroFields(),
          field('dutiesTitle', 'Tiêu đề khối cơ sở & dịch vụ', 'rich', { hint: RICH_HINT }),
          field('partnersTitle', 'Tiêu đề khối ban ngành đồng hành'),
          field('partners', 'Các ban ngành đồng hành (mỗi dòng một ban)', 'lines'),
          field('photoTitle', 'Tiêu đề dải ảnh cuối trang'),
          photoTagField(),
        ],
        defaults: {
          ...pageHero(
            'Chúng mình cùng phục vụ',
            'Bồi linh, truyền giảng, công tác xã hội, dã ngoại, huấn luyện — được gây dựng để đi ra.',
          ),
          dutiesTitle: 'Quản lý cơ sở & *dịch vụ*',
          partnersTitle: 'Đồng hành cùng các ban ngành Hội Thánh',
          partners: ['Ban Phiên dịch', 'Ban Trình chiếu', 'Trường Chúa Nhật', 'Ban Đàn', 'Ban Trang trí', 'Ban Âm thanh', 'Ban Thiếu Nhi', 'Ban Ấu Nhi'],
          photoTitle: 'Dấu chân phục vụ',
          photoTag: '',
        },
      },
      {
        key: 'ministries',
        label: 'Các mảng mục vụ',
        hint: 'Chỉnh sửa ảnh, mô tả và trang đích trực quan tại Dashboard → Trình điều chỉnh → Trang Mục vụ.',
        list: { itemLabel: 'mục vụ', titleField: 'title' },
        fields: [
          field('kind', 'Nhóm (vd: Thuộc linh)'),
          field('title', 'Tên'),
          field('desc', 'Mô tả', 'textarea'),
          icon(),
          field('link', 'Trang đích khi nhấn vào (vd: /muc-vu, /tin-tuc)'),
          ...cardImageFields(),
        ],
        defaults: withCardImage([
          {
            kind: 'Thuộc linh',
            title: 'Bồi linh',
            desc: 'Chương trình bồi linh hằng năm gây dựng đời sống thuộc linh cho ban viên.',
            icon: 'flame',
            link: '/muc-vu',
          },
          {
            kind: 'Sứ mệnh',
            title: 'Truyền giảng',
            desc: 'Những chương trình truyền giảng chia sẻ Tin Lành cho người chưa tin — trọng tâm sứ mệnh của Hội Thánh.',
            icon: 'megaphone',
            link: '/muc-vu',
          },
          {
            kind: 'Cộng đồng',
            title: 'Công tác xã hội',
            desc: 'Chương trình sẻ chia, hỗ trợ cộng đồng và kết nối với các Hội Thánh gặp khó khăn.',
            icon: 'heart',
            link: '/muc-vu',
          },
          {
            kind: 'Gắn kết',
            title: 'Du lịch – dã ngoại',
            desc: 'Những chuyến đi hằng năm để gắn kết tình thân giữa các ban viên, kết nối tình anh em trong Chúa.',
            icon: 'compass',
            link: '/muc-vu',
          },
          {
            kind: 'Đào tạo',
            title: 'Huấn luyện',
            desc: 'Đào tạo cho các tiểu ban: nhóm trưởng, truyền giảng, thăm viếng, âm nhạc, đào tạo các lớp kế thừa cho thế hệ tiếp theo.',
            icon: 'training',
            link: '/muc-vu',
          },
          {
            kind: 'Giao lưu',
            title: 'Họp bạn Thanh Niên',
            desc: 'Giao lưu, họp bạn với Ban Thanh Niên của các Hội Thánh bạn.',
            icon: 'friends',
            link: '/muc-vu',
          },
        ]),
      },
      {
        key: 'duties',
        label: 'Cơ sở & dịch vụ quản lý',
        list: { itemLabel: 'mục', titleField: 'title' },
        fields: [field('title', 'Tên'), field('desc', 'Mô tả', 'textarea'), icon()],
        defaults: [
          {
            title: 'Nhà trọ sinh viên',
            desc: 'Quản lý hai nhà trọ sinh viên — chỗ ở và môi trường thuộc linh cho sinh viên xa nhà.',
            icon: 'home',
          },
          { title: 'Quầy sách Cơ Đốc', desc: 'Phục vụ Hội Thánh qua việc quản lý quầy sách Cơ Đốc.', icon: 'books' },
        ],
      },
    ],
  },
  {
    id: 'contact',
    label: 'Liên hệ',
    path: '/lien-he',
    sections: [
      {
        key: 'contactPage',
        label: 'Nội dung trang',
        fields: [
          ...pageHeroFields(),
          field('title', 'Tiêu đề khối liên hệ', 'rich', { hint: RICH_HINT }),
          field('lead', 'Mô tả khối liên hệ', 'textarea'),
          field('followTitle', 'Tiêu đề thẻ mạng xã hội'),
        ],
        defaults: {
          ...pageHero('Kết nối cùng chúng mình', 'Địa chỉ nhà thờ, bản đồ chỉ đường và các kênh liên lạc của Ban Thanh Niên.'),
          title: 'Ghé thăm & *kết nối*',
          lead: 'Bạn muốn nhắn tin cho chúng mình? Bấm nút tin nhắn ở góc phải màn hình để trò chuyện hoặc đăng ký tham gia cùng Ban nhé.',
          followTitle: 'Theo dõi Ban Thanh Niên',
        },
      },
      {
        key: 'contacts',
        label: 'Địa chỉ liên hệ',
        list: { itemLabel: 'địa chỉ', titleField: 'title' },
        fields: [field('title', 'Tên địa điểm'), field('desc', 'Địa chỉ', 'textarea')],
        defaults: [
          { title: 'Hội Thánh Tin Lành Việt Nam – Chi Hội Sài Gòn', desc: '155 Trần Hưng Đạo, Phường Cầu Ông Lãnh, TP. Hồ Chí Minh' },
          { title: 'Phòng sinh hoạt Ban Thanh Niên', desc: 'Lầu 2, số 161 Đề Thám, Phường Cầu Ông Lãnh, TP. Hồ Chí Minh' },
        ],
      },
    ],
  },
  {
    id: 'giving',
    label: 'Dâng hiến',
    path: '/dang-hien',
    sections: [
      {
        key: 'givingPage',
        label: 'Nội dung trang',
        fields: [
          ...pageHeroFields(),
          field('intro', 'Lời mời dâng hiến', 'textarea'),
          field('verse', 'Câu Kinh Thánh', 'textarea'),
          field('verseRef', 'Trích dẫn (VD II Cô-rinh-tô 9:7)'),
          field('note', 'Lưu ý / cách ghi nội dung chuyển khoản', 'textarea', {
            hint: 'Hiện dưới các tài khoản. VD: ghi rõ "Dâng hiến BTN" để Ban dễ đối chiếu.',
          }),
          field('showInNav', 'Hiện nút "Dâng hiến" trên thanh menu', 'checkbox'),
        ],
        defaults: {
          ...pageHero('Dâng hiến', 'Mỗi phần dâng hiến của bạn góp vào các sinh hoạt, mục vụ và công tác xã hội của Ban Thanh Niên.'),
          intro: 'Cảm ơn bạn đã đồng hành cùng Ban Thanh Niên. Bạn có thể dâng hiến trực tiếp tại buổi nhóm Chúa Nhật hoặc chuyển khoản theo thông tin bên dưới.',
          verse: 'Mỗi người nên tùy theo lòng mình đã định mà quyên ra, không phải phàn nàn hay là vì ép uổng; vì Đức Chúa Trời yêu kẻ dâng của cách vui lòng.',
          verseRef: 'II Cô-rinh-tô 9:7',
          note: 'Nội dung chuyển khoản: Dâng hiến BTN + tên của bạn (có thể để trống tên nếu muốn).',
          showInNav: true,
        },
      },
      {
        key: 'givingAccounts',
        label: 'Tài khoản & mã QR',
        hint: 'Mỗi tài khoản một thẻ. Ảnh QR: tải ảnh mã QR từ app ngân hàng (VietQR), crop vừa khung mã.',
        list: { itemLabel: 'tài khoản', titleField: 'bank' },
        fields: [
          field('label', 'Mục đích (VD Quỹ Ban Thanh Niên)'),
          field('bank', 'Ngân hàng (VD Vietcombank – CN TP. HCM)'),
          field('accountName', 'Tên tài khoản'),
          field('accountNumber', 'Số tài khoản'),
          field('transferNote', 'Nội dung chuyển khoản gợi ý'),
          field('qr', 'Ảnh mã QR', 'image'),
        ],
        defaults: [],
      },
    ],
  },
  {
    id: 'media',
    label: 'Tin tức & Thư viện',
    path: '/tin-tuc',
    sections: [
      {
        key: 'newsPage',
        label: 'Trang Tin tức',
        hint: 'Bài viết đăng ở mục "Đăng bài Tin tức".',
        fields: pageHeroFields(),
        defaults: pageHero('Tin tức & bài viết', 'Tin tức, thông báo và bài viết về các hoạt động của Ban Thanh Niên HTTL Sài Gòn.'),
      },
      {
        key: 'galleryPage',
        label: 'Trang Thư viện ảnh',
        hint: 'Ảnh đăng ở mục "Khoảnh khắc" — lọc được theo năm, album và tag.',
        fields: pageHeroFields(),
        defaults: pageHero(
          'Thư viện ảnh',
          'Hình ảnh thờ phượng, nhóm lại và phục vụ của Ban Thanh Niên HTTL Sài Gòn qua các năm.',
        ),
      },
    ],
  },
  {
    id: 'sermons',
    label: 'Bài giảng',
    path: '/bai-giang',
    sections: [
      {
        key: 'sermonsPage',
        label: 'Trang Bài giảng',
        hint: 'Bài giảng soạn ở "Sổ ghi chép" (loại Bài giảng, bật Công khai) — kèm audio/YouTube được.',
        fields: pageHeroFields(),
        defaults: pageHero('Bài giảng', 'Lưu giữ Lời Chúa đã được chia sẻ tại Ban Thanh Niên — đọc lại, suy ngẫm và chia sẻ.'),
      },
    ],
  },
  {
    id: 'devotions',
    label: 'Tĩnh nguyện',
    path: '/tinh-nguyen',
    sections: [
      {
        key: 'devotionsPage',
        label: 'Trang Tĩnh nguyện',
        hint: 'Bài tĩnh nguyện soạn ở màn hình "Tĩnh nguyện" (đăng bài, chọn chuyên mục Tĩnh nguyện).',
        fields: pageHeroFields(),
        defaults: pageHero('Tĩnh nguyện', 'Mỗi ngày một đoạn Kinh Thánh và vài dòng suy ngẫm để đọc chậm, cầu nguyện và sống theo Lời Chúa.'),
      },
    ],
  },
  {
    id: 'videos',
    label: 'Video',
    path: '/video',
    sections: [
      {
        key: 'videosPage',
        label: 'Trang Video',
        hint: 'Trang hiển thị các video thờ phượng, lời chứng và hoạt động của Ban Thanh Niên.',
        fields: pageHeroFields(),
        defaults: pageHero('Thư viện Video', 'Những khoảnh khắc thờ phượng, lời chứng và sinh hoạt được ghi lại qua từng chương trình.'),
      },
      {
        key: 'videos',
        label: 'Danh sách Video (Embed Link)',
        hint: 'Quản lý trực quan hơn tại menu "Đăng Video". Chỉ cần dán link YouTube, Facebook, Vimeo, TikTok hoặc Google Drive.',
        list: { itemLabel: 'video', titleField: 'title' },
        fields: [
          field('id', 'Mã video'),
          field('title', 'Tiêu đề video'),
          field('url', 'Đường dẫn video (YouTube, Facebook, Vimeo, TikTok, Drive)', 'url'),
          field('category', 'Chuyên mục', 'select', {
            options: [
              { value: 'Sinh hoạt & Thông công', label: 'Sinh hoạt & Thông công' },
              { value: 'Thờ phượng & Ngợi khen', label: 'Thờ phượng & Ngợi khen' },
              { value: 'Lời chứng & Chia sẻ', label: 'Lời chứng & Chia sẻ' },
              { value: 'Bài giảng & Bồi linh', label: 'Bài giảng & Bồi linh' },
              { value: 'Sự kiện & Dã ngoại', label: 'Sự kiện & Dã ngoại' },
            ],
          }),
          field('date', 'Ngày đăng (YYYY-MM-DD)'),
          field('description', 'Mô tả ngắn', 'textarea'),
          field('featured', 'Nổi bật trên Trang chủ', 'checkbox'),
          field('highlight', 'Video lớn của khối nổi bật (chỉ chọn 1)', 'checkbox'),
          field('published', 'Công khai trên Website', 'checkbox'),
        ],
        defaults: [],
      },
    ],
  },
  {
    id: 'structure',
    label: 'Cấu trúc web',
    path: '/',
    sections: [
      {
        key: 'homeSections',
        label: 'Thứ tự & ẩn/hiện khối Trang chủ',
        hint: 'Bấm ↑ / ↓ để đổi thứ tự các khối trên trang chủ, hoặc bỏ chọn "Hiển thị" để tạm ẩn khối đó.',
        list: { itemLabel: 'khối trang chủ', titleField: 'label' },
        fields: [
          field('id', 'Loại khối', 'select', {
            options: [
              { value: 'hero', label: 'Phần mở đầu (Hero)' },
              { value: 'marquee', label: 'Băng chữ chạy' },
              { value: 'manifesto', label: 'Giới thiệu & Sứ mệnh' },
              { value: 'stories', label: 'Bài chia sẻ & Tin tức' },
              { value: 'videos', label: 'Video nổi bật' },
              { value: 'bento', label: 'Lưới tổng quan (Bento)' },
              { value: 'ministries', label: 'Các mảng mục vụ' },
              { value: 'schedule', label: 'Lịch sinh hoạt tuần' },
              { value: 'ring', label: 'Khoảnh khắc / Thư viện ảnh' },
              { value: 'custom', label: 'Khối thông tin bổ sung' },
              { value: 'cta', label: 'Lời mời Chúa Nhật (CTA cuối)' },
            ],
          }),
          field('label', 'Tên gợi nhớ'),
          field('visible', 'Hiển thị trên trang chủ', 'checkbox'),
        ],
        defaults: [
          { id: 'hero', label: 'Phần mở đầu (Hero)', visible: true },
          { id: 'manifesto', label: 'Giới thiệu & Sứ mệnh', visible: true },
          { id: 'stories', label: 'Bài chia sẻ & Tin tức', visible: true },
          { id: 'videos', label: 'Video nổi bật', visible: true },
          { id: 'ministries', label: 'Các mảng mục vụ', visible: true },
          { id: 'schedule', label: 'Lịch sinh hoạt tuần', visible: true },
          { id: 'ring', label: 'Khoảnh khắc / Thư viện ảnh', visible: true },
          { id: 'custom', label: 'Khối thông tin bổ sung', visible: true },
          { id: 'cta', label: 'Lời mời Chúa Nhật (CTA cuối)', visible: true },
          { id: 'marquee', label: 'Băng chữ chạy', visible: false },
          { id: 'bento', label: 'Lưới tổng quan (Bento)', visible: false },
        ],
      },
      {
        key: 'navItems',
        label: 'Menu điều hướng website',
        hint: 'Đổi tên, sắp xếp lại hoặc ẩn/hiện các mục trên thanh điều hướng và chân trang.',
        list: { itemLabel: 'mục menu', titleField: 'label' },
        fields: [
          field('to', 'Trang đích', 'select', {
            options: [
              { value: '/gioi-thieu', label: 'Giới thiệu (/gioi-thieu)' },
              { value: '/chu-de', label: 'Chủ đề năm (/chu-de)' },
              { value: '/sinh-hoat', label: 'Sinh hoạt (/sinh-hoat)' },
              { value: '/muc-vu', label: 'Mục vụ (/muc-vu)' },
              { value: '/tin-tuc', label: 'Tin tức (/tin-tuc)' },
              { value: '/bai-giang', label: 'Bài giảng (/bai-giang)' },
              { value: '/tinh-nguyen', label: 'Tĩnh nguyện (/tinh-nguyen)' },
              { value: '/video', label: 'Video (/video)' },
              { value: '/thu-vien', label: 'Thư viện ảnh (/thu-vien)' },
              { value: '/lien-he', label: 'Liên hệ (/lien-he)' },
            ],
          }),
          field('label', 'Tên hiển thị'),
          field('group', 'Nhóm menu thả xuống', 'text', {
            hint: 'Các mục cùng tên nhóm gộp thành một menu thả xuống (VD: "Bài đọc"). Để trống = mục riêng.',
          }),
          field('visible', 'Hiển thị trên menu', 'checkbox'),
        ],
        defaults: [
          { to: '/gioi-thieu', label: 'Giới thiệu', group: '', visible: true },
          { to: '/chu-de', label: 'Chủ đề năm', group: '', visible: true },
          { to: '/sinh-hoat', label: 'Sinh hoạt', group: '', visible: true },
          { to: '/muc-vu', label: 'Mục vụ', group: '', visible: true },
          { to: '/tin-tuc', label: 'Tin tức', group: 'Bài đọc', visible: true },
          { to: '/bai-giang', label: 'Bài giảng', group: 'Bài đọc', visible: true },
          { to: '/tinh-nguyen', label: 'Tĩnh nguyện', group: 'Bài đọc', visible: true },
          { to: '/video', label: 'Video', group: '', visible: true },
          { to: '/thu-vien', label: 'Thư viện ảnh', group: '', visible: true },
          { to: '/lien-he', label: 'Liên hệ', group: '', visible: true },
        ],
      },
      {
        key: 'customBlocks',
        label: 'Khối thông tin bổ sung',
        hint: 'Thêm các mục thông tin mới (thông báo đặc biệt, chương trình sắp tới, lời chứng…) lên bất kỳ trang nào mà không cần sửa code.',
        list: { itemLabel: 'khối thông tin', titleField: 'title' },
        fields: [
          field('page', 'Hiển thị ở trang', 'select', {
            options: [
              { value: 'home', label: 'Trang chủ (/)' },
              { value: 'about', label: 'Giới thiệu (/gioi-thieu)' },
              { value: 'activities', label: 'Sinh hoạt (/sinh-hoat)' },
              { value: 'ministry', label: 'Mục vụ (/muc-vu)' },
              { value: 'contact', label: 'Liên hệ (/lien-he)' },
              { value: 'giving', label: 'Dâng hiến (/dang-hien)' },
            ],
          }),
          field('eyebrow', 'Nhãn nhỏ (tùy chọn)'),
          field('title', 'Tiêu đề', 'rich', { hint: RICH_HINT }),
          field('body', 'Nội dung chi tiết', 'textarea'),
          ...cardImageFields(),
          field('ctaLabel', 'Chữ trên nút liên kết (tùy chọn)'),
          field('ctaUrl', 'Đường dẫn nút (https://… hoặc /sinh-hoat)'),
          field('visible', 'Hiển thị', 'checkbox'),
        ],
        defaults: [],
      },
    ],
  },
];

export const SITE_SECTIONS: SiteSection[] = SITE_PAGES.flatMap((page) => page.sections);

/* ---------- Chuẩn hoá dữ liệu đã lưu (dữ liệu sai kiểu không được làm vỡ trang) ---------- */

const isRecord = (value: unknown): value is SiteRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Chỉ cho phép liên kết http(s)/mailto/tel — chặn javascript: lọt vào href của landing. */
const SAFE_URL = /^(https?:\/\/|mailto:|tel:)/i;

/** Tag ảnh: NFC (tiếng Việt gõ trên iPhone và Windows có thể khác dạng mã) + bỏ khoảng trắng thừa. */
/** "Học Kinh Thánh" → "hoc-kinh-thanh" (bỏ dấu tiếng Việt, đ → d, chỉ a-z 0-9 và gạch nối). */
export const slugify = (value: unknown): string =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

/**
 * Đường dẫn trang chi tiết của từng buổi trong lịch tuần (/sinh-hoat/<slug>): dùng ô `slug` nếu có, không thì
 * tạo từ tên hoạt động; trùng nhau thì thêm -2, -3…; trống hẳn thì "hoat-dong-<số thứ tự>". Cùng thứ tự với danh sách.
 */
export const activitySlugs = (items: readonly SiteRecord[]): string[] => {
  const used = new Set<string>();
  return items.map((item, i) => {
    const base = slugify(item.slug) || slugify(item.what) || `hoat-dong-${i + 1}`;
    let slug = base;
    for (let n = 2; used.has(slug); n += 1) slug = `${base}-${n}`;
    used.add(slug);
    return slug;
  });
};

export const normalizeTag = (value: unknown): string => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ');

/** So khớp tag không phân biệt hoa thường. */
export const sameTag = (a: unknown, b: unknown): boolean =>
  normalizeTag(a).toLocaleLowerCase('vi') === normalizeTag(b).toLocaleLowerCase('vi') && normalizeTag(a) !== '';

const normalizeValue = (spec: SiteField, value: unknown, fallback: unknown): unknown => {
  if (value == null) return fallback;
  switch (spec.type) {
    case 'checkbox':
      return Boolean(value);
    case 'lines':
      return (Array.isArray(value) ? value : String(value).split('\n'))
        .map((line) => String(line).trim())
        .filter(Boolean);
    case 'tag':
      return normalizeTag(value);
    case 'url': {
      const url = String(value ?? '').trim();
      return url === '' || SAFE_URL.test(url) ? url : '';
    }
    default:
      return value == null ? '' : String(value);
  }
};

/* ---------- Tiếng Anh ----------
 * Ô chữ (text/textarea/rich/lines, không phải ô chọn) có thể có bản tiếng Anh lưu cạnh bản Việt
 * dưới tên `<ô>_en`. Chưa nhập bản Anh → landing tra bảng dịch theo câu tiếng Việt (translations.ts);
 * câu Việt đã sửa mà chưa dịch lại thì hiện tiếng Việt, không hiện bản dịch cũ lệch nghĩa. */

export const enKey = (name: string): string => `${name}_en`;

/** Ô chữ nhưng là mã / ngày / giờ / số / email / đường dẫn — dùng chung cho cả hai ngôn ngữ. */
// group (nhóm menu) dùng làm khoá gộp menu thả xuống → không dịch tại chỗ; landing hiển thị t(group).
const SHARED_TEXT_FIELDS = new Set(['id', 'date', 'time', 'num', 'email', 'link', 'ctaUrl', 'group', 'slug', 'galleryTags']);

export const isTranslatable = (spec: SiteField): boolean =>
  !spec.options && !SHARED_TEXT_FIELDS.has(spec.name) && (spec.type === 'text' || spec.type === 'textarea' || spec.type === 'rich' || spec.type === 'lines');

const isFilled = (value: unknown): boolean => (Array.isArray(value) ? value.length > 0 : value != null && value !== '');

const normalizeRecord = (section: SiteSection, value: unknown, base: SiteRecord): SiteRecord => {
  const source = isRecord(value) ? value : {};
  const record: SiteRecord = {};
  for (const spec of section.fields) {
    record[spec.name] = normalizeValue(spec, source[spec.name], base[spec.name]);
    if (!isTranslatable(spec)) continue;
    const en = normalizeValue(spec, source[enKey(spec.name)], base[enKey(spec.name)]);
    if (isFilled(en)) record[enKey(spec.name)] = en;
  }
  return record;
};

/**
 * Bản hiển thị theo ngôn ngữ: 'en' → mỗi ô chữ lấy `<ô>_en`, không có thì tra `translate(câu Việt)`,
 * không có nữa thì giữ tiếng Việt. 'vi' → trả nguyên.
 */
export const localizeSiteContent = (
  content: SiteContent,
  lang: 'vi' | 'en',
  translate: (vi: string) => string | undefined,
): SiteContent => {
  if (lang === 'vi') return content;
  const localizeRecord = (section: SiteSection, record: SiteRecord): SiteRecord => {
    const out: SiteRecord = { ...record };
    for (const spec of section.fields) {
      if (!isTranslatable(spec)) continue;
      const en = record[enKey(spec.name)];
      const vi = record[spec.name];
      if (isFilled(en)) out[spec.name] = en;
      else if (Array.isArray(vi)) out[spec.name] = vi.map((line) => translate(String(line)) ?? line);
      else if (typeof vi === 'string' && vi) out[spec.name] = translate(vi) ?? vi;
    }
    return out;
  };
  const localized: SiteContent = {};
  for (const section of SITE_SECTIONS) {
    const value = content[section.key];
    localized[section.key] = Array.isArray(value)
      ? value.map((item) => localizeRecord(section, item))
      : localizeRecord(section, value as SiteRecord);
  }
  return localized;
};

/** Mục trống của một danh sách — dashboard dùng khi bấm "Thêm". */
export const blankSiteItem = (section: SiteSection): SiteRecord =>
  Object.fromEntries(
    section.fields.map((spec) => [
      spec.name,
      spec.type === 'lines' ? [] : spec.type === 'checkbox' ? false : spec.options ? spec.options[0].value : '',
    ]),
  );

/** Ghép nội dung đã lưu lên giá trị mặc định; mục chưa lưu / sai kiểu → mặc định. */
export const mergeSiteContent = (saved: unknown): SiteContent => {
  const source = isRecord(saved) ? saved : {};
  const content: SiteContent = {};
  for (const section of SITE_SECTIONS) {
    const value = source[section.key];
    if (section.list) {
      // Mặc định cũng đi qua chuẩn hoá → ghép nhiều lần cho cùng kết quả (dashboard so sánh để biết mục nào đã sửa).
      const list = (Array.isArray(value) ? value : (section.defaults as SiteRecord[])).map((item) =>
        normalizeRecord(section, item, blankSiteItem(section)),
      );
      if (section.key === 'homeSections' && Array.isArray(value)) {
        const hasId = (id: string) => list.some((row) => row.id === id);
        if (!hasId('stories')) {
          const idx = list.findIndex((row) => row.id === 'manifesto');
          list.splice(idx >= 0 ? idx + 1 : 1, 0, { id: 'stories', label: 'Bài chia sẻ & Tin tức', visible: true });
        }
        if (!hasId('videos')) {
          const idx = list.findIndex((row) => row.id === 'stories');
          list.splice(idx >= 0 ? idx + 1 : 2, 0, { id: 'videos', label: 'Video nổi bật', visible: true });
        }
      }
      if (section.key === 'navItems' && Array.isArray(value) && !list.some((row) => row.to === '/video')) {
        const idx = list.findIndex((row) => row.to === '/thu-vien');
        list.splice(idx >= 0 ? idx : Math.max(0, list.length - 1), 0, {
          to: '/video',
          label: 'Video',
          visible: true,
        });
      }
      if (section.key === 'navItems' && Array.isArray(value) && !list.some((row) => row.to === '/tinh-nguyen')) {
        // Menu đã lưu trước khi có Tĩnh nguyện: thêm mục sau Bài giảng; chưa ai đặt nhóm nào thì gộp
        // Tin tức · Bài giảng · Tĩnh nguyện thành "Bài đọc" (đã có nhóm → giữ nguyên lựa chọn của admin).
        const grouped = list.some((row) => String(row.group || '').trim());
        if (!grouped) for (const row of list) if (row.to === '/tin-tuc' || row.to === '/bai-giang') row.group = 'Bài đọc';
        const after = list.findIndex((row) => row.to === '/bai-giang');
        list.splice(after >= 0 ? after + 1 : list.length, 0, {
          to: '/tinh-nguyen',
          label: 'Tĩnh nguyện',
          group: grouped ? '' : 'Bài đọc',
          visible: true,
        });
      }
      // Mục chèn thêm ở trên là object tay → chuẩn hoá lại để ghép nhiều lần vẫn ra cùng kết quả.
      content[section.key] = list.map((item) => normalizeRecord(section, item, blankSiteItem(section)));
    } else {
      content[section.key] = normalizeRecord(section, value, section.defaults as SiteRecord);
    }
  }
  return content;
};

/**
 * Link ảnh người dùng dán → URL hiển thị được. Hỗ trợ link chia sẻ Google Drive
 * (…/file/d/<id>/…, ?id=<id>) hoặc ID trần; còn lại chỉ nhận https://. Không hợp lệ → ''.
 */
export const toSiteImageUrl = (input: unknown, width = 1600): string => {
  const value = String(input ?? '').trim();
  const driveId =
    value.match(/drive\.google\.com\/(?:file\/d\/|.*[?&]id=)([\w-]{20,})/)?.[1] ??
    (/^[\w-]{25,}$/.test(value) ? value : null);
  // Máy chủ ảnh lh3 trực tiếp (không qua redirect của drive.google.com/thumbnail), -rw = WebP.
  if (driveId) return `https://lh3.googleusercontent.com/d/${driveId}=w${width}-rw`;
  return /^https:\/\//i.test(value) ? value : '';
};
