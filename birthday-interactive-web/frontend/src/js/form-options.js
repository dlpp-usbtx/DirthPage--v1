export const VIETNAM_PROVINCES = [
  'Thành phố Hà Nội',
  'Thành phố Huế',
  'Tỉnh Lai Châu',
  'Tỉnh Điện Biên',
  'Tỉnh Sơn La',
  'Tỉnh Lạng Sơn',
  'Tỉnh Quảng Ninh',
  'Tỉnh Thanh Hóa',
  'Tỉnh Nghệ An',
  'Tỉnh Hà Tĩnh',
  'Tỉnh Cao Bằng',
  'Tỉnh Tuyên Quang',
  'Tỉnh Lào Cai',
  'Tỉnh Thái Nguyên',
  'Tỉnh Phú Thọ',
  'Tỉnh Bắc Ninh',
  'Tỉnh Hưng Yên',
  'Thành phố Hải Phòng',
  'Tỉnh Ninh Bình',
  'Tỉnh Quảng Trị',
  'Thành phố Đà Nẵng',
  'Tỉnh Quảng Ngãi',
  'Tỉnh Gia Lai',
  'Tỉnh Đắk Lắk',
  'Tỉnh Khánh Hòa',
  'Tỉnh Lâm Đồng',
  'Tỉnh Đồng Nai',
  'Tỉnh Tây Ninh',
  'Thành phố Hồ Chí Minh',
  'Tỉnh Đồng Tháp',
  'Tỉnh Vĩnh Long',
  'Thành phố Cần Thơ',
  'Tỉnh An Giang',
  'Tỉnh Cà Mau',
];

export const HCMC_UNIVERSITIES = [
  'Trường Đại học Bách khoa, ĐHQG-HCM',
  'Trường Đại học Khoa học Tự nhiên, ĐHQG-HCM',
  'Trường Đại học Khoa học Xã hội và Nhân văn, ĐHQG-HCM',
  'Trường Đại học Quốc tế, ĐHQG-HCM',
  'Trường Đại học Công nghệ Thông tin, ĐHQG-HCM',
  'Trường Đại học Kinh tế - Luật, ĐHQG-HCM',
  'Trường Đại học Kinh tế TP.HCM',
  'Trường Đại học Sư phạm TP.HCM',
  'Trường Đại học Sư phạm Kỹ thuật TP.HCM',
  'Trường Đại học Y Dược TP.HCM',
  'Trường Đại học Y khoa Phạm Ngọc Thạch',
  'Trường Đại học Tôn Đức Thắng',
  'Trường Đại học Công nghiệp TP.HCM',
  'Trường Đại học Tài chính - Marketing',
  'Trường Đại học Mở TP.HCM',
  'Trường Đại học Ngân hàng TP.HCM',
  'Trường Đại học Luật TP.HCM',
  'Trường Đại học Sài Gòn',
  'Trường Đại học Kiến trúc TP.HCM',
  'Trường Đại học Mỹ thuật TP.HCM',
  'Trường Đại học Giao thông vận tải - Phân hiệu TP.HCM',
  'Trường Đại học Công nghệ TP.HCM (HUTECH)',
  'Trường Đại học Nguyễn Tất Thành',
  'Trường Đại học Văn Lang',
  'Trường Đại học Văn Hiến',
  'Trường Đại học Hoa Sen',
  'Trường Đại học Gia Định',
  'Trường Đại học FPT - Phân hiệu TP.HCM',
  'Đại học RMIT Việt Nam - cơ sở Nam Sài Gòn',
  'Trường Đại học Fulbright Việt Nam',
];

export function populateSelect(select, options) {
  const fragment = document.createDocumentFragment();
  options.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    fragment.append(option);
  });
  select.append(fragment);
}
