export function getBackgroundColor(colorNumber: number, customColor?: string | null) {
  if (customColor) return "";
  
  switch (colorNumber % 18) {
    default:
    case 0:
      return "bg-tracker-light-fuchsia dark:bg-tracker-dark-fuchsia";
    case 1:
      return "bg-tracker-light-pink dark:bg-tracker-dark-pink";
    case 2:
      return "bg-tracker-light-red dark:bg-tracker-dark-red";
    case 3:
      return "bg-tracker-light-orange dark:bg-tracker-dark-orange";
    case 4:
      return "bg-tracker-light-yellow dark:bg-tracker-dark-yellow";
    case 5:
      return "bg-tracker-light-lime dark:bg-tracker-dark-lime";
    case 6:
      return "bg-tracker-light-emerald dark:bg-tracker-dark-emerald";
    case 7:
      return "bg-tracker-light-cyan dark:bg-tracker-dark-cyan";
    case 8:
      return "bg-tracker-light-blue dark:bg-tracker-dark-blue";
    case 9:
      return "bg-tracker-light-indigo dark:bg-tracker-dark-indigo";
    case 10:
      return "bg-tracker-light-magenta dark:bg-tracker-dark-magenta";
    case 11:
      return "bg-tracker-light-rose dark:bg-tracker-dark-rose";
    case 12:
      return "bg-tracker-light-amber dark:bg-tracker-dark-amber";
    case 13:
      return "bg-tracker-light-gold dark:bg-tracker-dark-gold";
    case 14:
      return "bg-tracker-light-teal dark:bg-tracker-dark-teal";
    case 15:
      return "bg-tracker-light-sky dark:bg-tracker-dark-sky";
    case 16:
      return "bg-tracker-light-slate dark:bg-tracker-dark-slate";
    case 17:
      return "bg-tracker-light-brown dark:bg-tracker-dark-brown";
  }
}

export function getOutlineColor(colorNumber: number) {
  switch (colorNumber % 18) {
    default:
    case 0:
      return "outline-tracker-light-fuchsia";
    case 1:
      return "outline-tracker-light-pink";
    case 2:
      return "outline-tracker-light-red";
    case 3:
      return "outline-tracker-light-orange";
    case 4:
      return "outline-tracker-light-yellow";
    case 5:
      return "outline-tracker-light-lime";
    case 6:
      return "outline-tracker-light-emerald";
    case 7:
      return "outline-tracker-light-cyan";
    case 8:
      return "outline-tracker-light-blue";
    case 9:
      return "outline-tracker-light-indigo";
    case 10:
      return "outline-tracker-light-magenta";
    case 11:
      return "outline-tracker-light-rose";
    case 12:
      return "outline-tracker-light-amber";
    case 13:
      return "outline-tracker-light-gold";
    case 14:
      return "outline-tracker-light-teal";
    case 15:
      return "outline-tracker-light-sky";
    case 16:
      return "outline-tracker-light-slate";
    case 17:
      return "outline-tracker-light-brown";
  }
}

export function getColor(colorNumber: number) {
  switch (colorNumber % 18) {
    default:
    case 0:
      return "#9c43b2";
    case 1:
      return "#af2d6c";
    case 2:
      return "#ab2022";
    case 3:
      return "#c85217";
    case 4:
      return "#a58421";
    case 5:
      return "#6d9142";
    case 6:
      return "#378873";
    case 7:
      return "#5092a3";
    case 8:
      return "#4064a4";
    case 9:
      return "#5b46a8";
    case 10:
      return "#a8328a";
    case 11:
      return "#b03746";
    case 12:
      return "#c06a1e";
    case 13:
     
