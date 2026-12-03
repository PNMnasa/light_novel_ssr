import type { Story, TranslationTeam } from './types.ts';

export const defaultTeams: TranslationTeam[] = [
  {
    id: 't1',
    name: 'Hắc Ám Team',
    short: 'HA',
    founded: '2022',
    desc: 'Chuyên dịch các thể loại Dark Fantasy, Hành động và Dị giới kịch tính.',
  },
  {
    id: 't2',
    name: 'Mùa Thu Nhỏ',
    short: 'MT',
    founded: '2023',
    desc: 'Nhóm dịch yêu thích những câu chuyện nhẹ nhàng, lãng mạn và âm nhạc.',
  },
  {
    id: 't3',
    name: 'Kiếm Khách Hội',
    short: 'KK',
    founded: '2021',
    desc: 'Tập trung vào các bộ truyện dài kỳ về võ thuật và phiêu lưu.',
  },
];

export const defaultStories: Story[] = [
  {
    id: 1,
    title: 'Hành Trình Dị Giới',
    genre: 'Isekai',
    length: 'long',
    status: 'ongoing',
    collabType: 'coop',
    teamIds: ['t1', 't3'],
    author: 'Nguyễn Minh',
    ebookUrl: 'https://bookwalker.jp/',
    license: 'Chưa có bản quyền (Fan Translation)',
    ageRating: '13+',
    contentTags: [],
    desc: 'Một lập trình viên vô tình xuyên không sang thế giới phép thuật và kiếm thuật.',
    chapters: [
      {
        title: 'Chương 1: Khởi đầu mới',
        teamId: 't1',
        content:
          'Ánh sáng chói lòa từ màn hình máy tính vụt tắt. Khi mở mắt ra, Minh thấy mình đang nằm giữa một khu rừng rậm rạp...',
      },
      {
        title: 'Chương 2: Thanh kiếm cổ',
        teamId: 't3',
        content:
          'Bước ra khỏi bìa rừng, cậu bắt gặp một ngôi làng nhỏ đang bị quái vật tấn công...',
      },
    ],
    backupLinks: [
      {
        id: 'bl1',
        provider: 'Google Drive',
        url: 'https://drive.google.com/',
        label: 'Bản PDF + EPUB (Tập 1)',
      },
      {
        id: 'bl2',
        provider: 'Mega',
        url: 'https://mega.nz/',
        label: 'Link dự phòng Mega',
      },
    ],
  },
  {
    id: 2,
    title: 'Giai Điệu Đêm Mưa',
    genre: 'Music',
    length: 'short',
    status: 'completed',
    collabType: 'solo',
    teamIds: ['t2'],
    author: 'Trần Thu Hà',
    license: 'Tác phẩm gốc (Original)',
    ageRating: 'all',
    contentTags: [],
    desc: 'Câu chuyện nhẹ nhàng về hai nghệ sĩ đường phố gặp nhau dưới mái hiên ngày mưa.',
    chapters: [
      {
        title: 'Chương 1: Bản nhạc chưa đặt tên',
        teamId: 't2',
        content:
          'Tiếng đàn piano vang lên đều đặn hòa cùng tiếng mưa rơi tí tách bên ngoài khung cửa sổ...',
      },
      {
        title: 'Chương 2: Lời tạm biệt (Hết)',
        teamId: 't2',
        content:
          'Cơn mưa tạnh hẳn, ánh nắng chiều xuyên qua kẽ lá báo hiệu một khởi đầu mới cho cả hai.',
      },
    ],
    backupLinks: [
      {
        id: 'bl3',
        provider: 'MediaFire',
        url: 'https://www.mediafire.com/',
        label: 'Trọn bộ Full (TXT + EPUB)',
      },
    ],
  },
  {
    id: 3,
    title: 'Bóng Tối Thành Phố Ngầm',
    genre: 'Dark',
    length: 'medium',
    status: 'hiatus',
    collabType: 'solo',
    teamIds: ['t1', 't2'],
    author: 'Lê Hoàng',
    ebookUrl: 'https://www.amazon.com/kindle-dbs/storefront',
    license: 'Bản quyền chính thức (Licensed)',
    ageRating: '16+',
    contentTags: ['ai_translated'],
    desc: 'Cuộc điều tra những vụ mất tích bí ẩn tại khu ổ chuột (Có 2 nhóm dịch độc lập).',
    chapters: [
      {
        title: 'Chương 1: Dấu vết [Bản Hắc Ám Team]',
        teamId: 't1',
        content: 'Không ai ở khu vực số 9 dám bước chân ra đường sau nửa đêm...',
      },
      {
        title: 'Chương 1: Dấu vết [Bản Mùa Thu Nhỏ]',
        teamId: 't2',
        content:
          'Màn sương dày đặc bao phủ con hẻm nhỏ khu số 9 mỗi khi đồng hồ điểm 12 giờ...',
      },
      {
        title: 'Chương 2: Manh mối dưới cống ngầm',
        teamId: 't1',
        content:
          'Ánh đèn pin yếu ớt soi rọi những bức tường ẩm mốc bên dưới khu ổ chuột...',
      },
    ],
    backupLinks: [
      {
        id: 'bl4',
        provider: 'OneDrive',
        url: 'https://onedrive.live.com/',
        label: 'Bản lưu trữ OneDrive (PDF)',
      },
    ],
  },
];

export function freshDefaultData(): {
  teams: TranslationTeam[];
  stories: Story[];
} {
  return {
    teams: structuredClone(defaultTeams),
    stories: structuredClone(defaultStories),
  };
}
