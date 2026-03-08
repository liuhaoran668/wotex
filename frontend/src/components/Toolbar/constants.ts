export const BLOCK_TYPES = [
  { label: "正文", value: "paragraph" },
  { label: "一级标题", value: "heading1" },
  { label: "二级标题", value: "heading2" },
  { label: "三级标题", value: "heading3" },
] as const;

export const FONTS = [
  { label: "宋体", value: '"SimSun", "STSong", "Songti SC", serif' },
  { label: "黑体", value: '"SimHei", "STHeiti", "Heiti SC", sans-serif' },
  { label: "楷体", value: '"KaiTi", "STKaiti", "Kaiti SC", serif' },
  { label: "仿宋", value: '"FangSong", "STFangsong", serif' },
  { label: "Times New Roman", value: '"Times New Roman", serif' },
  { label: "Arial", value: "Arial, sans-serif" },
] as const;

export const FONT_SIZES = [
  { label: "三号 (16pt)", value: "16pt" },
  { label: "小三 (15pt)", value: "15pt" },
  { label: "四号 (14pt)", value: "14pt" },
  { label: "小四 (12pt)", value: "12pt" },
  { label: "五号 (10.5pt)", value: "10.5pt" },
] as const;

export const ALIGNMENTS = [
  { label: "左对齐", value: "left" },
  { label: "居中", value: "center" },
  { label: "右对齐", value: "right" },
  { label: "两端对齐", value: "justify" },
] as const;
