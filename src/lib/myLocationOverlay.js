function locationDot(color, label) {
  return `<div title="${label}" style="position:relative;box-sizing:border-box;width:18px;height:18px;border:3px solid #fff;border-radius:50%;background:${color};box-shadow:0 0 0 2px ${color},0 2px 8px rgba(0,0,0,.3);pointer-events:none"><span style="position:absolute;left:50%;bottom:23px;transform:translateX(-50%);padding:3px 6px;border-radius:6px;background:#fff;color:${color};font:700 10px sans-serif;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.2)">${label}</span></div>`;
}

export const myLocationOverlay = locationDot("#2d82ef", "내 위치");
export const searchLocationOverlay = locationDot("#e38b32", "검색 위치");
export const nearMeParkingOverlay = '<div style="padding:3px 6px;border:1px solid #2d82ef;border-radius:8px;background:#e7f1ff;color:#1765c1;font:700 10px sans-serif;white-space:nowrap;pointer-events:none">내 주변 500m</div>';
export const nearSearchParkingOverlay = '<div style="padding:3px 6px;border:1px solid #e38b32;border-radius:8px;background:#fff0df;color:#9a4f09;font:700 10px sans-serif;white-space:nowrap;pointer-events:none">검색 주변 1km</div>';
export const selectedParkingOverlay = '<div style="padding:4px 7px;border:1px solid #12885a;border-radius:8px;background:#e7f7ed;color:#086b42;font:700 11px sans-serif;white-space:nowrap;pointer-events:none">선택한 주차장</div>';
