\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{thesis}[2024/01/01 WoTeX Default Thesis Template]
\LoadClass[12pt,a4paper,UTF8]{ctexbook}

% 宏包
\RequirePackage{geometry}
\RequirePackage{graphicx}
\RequirePackage{setspace}
\RequirePackage{fancyhdr}
\RequirePackage{hyperref}
\RequirePackage{caption}
\RequirePackage[backend=biber,style=gb7714-2015]{biblatex}

% 页面设置
\geometry{top=2.5cm, bottom=2.5cm, left=3cm, right=2.5cm}

% 行距
\onehalfspacing

% 页眉页脚
\pagestyle{fancy}
\fancyhf{}
\fancyhead[C]{\small\leftmark}
\fancyfoot[C]{\thepage}

% 英文主字体
\setmainfont{Times New Roman}

% 中文字号命令快捷方式（ctex 已内置 \zihao）
% \songti \heiti \kaishu \fangsong 也已由 ctex 定义
