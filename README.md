# 供应商评分比较器

简体中文 · [English](README.en.md)

设置价格、质量、交期和服务权重，比较供应商评分。

浏览器本机运行，无需注册，也无需配置付费接口。演示资料均为虚构示例。

[在线使用](https://tianchaodaxing-beep.github.io/pandao-suppliers/) · [下载版本](https://github.com/tianchaodaxing-beep/pandao-suppliers/releases/latest) · [全部工具](https://github.com/tianchaodaxing-beep/pandao-open-tools)

![界面预览](docs/preview.png)

## 开始使用

从版本页面下载工具压缩包，解压后双击 `index.html`。Windows 也可以双击 `启动工具.cmd`。需要保留整个目录，不能只复制 HTML 文件。

1. 填写四项权重，合计须为 100%；可以直接点「自动配平到 100%」。
2. 编辑或导入供应商和四项评分，每项 0 到 100 分。
3. 结果随输入实时重算，单项低于及格线或红警线的供应商会标红。
4. 点「复制评估结论」把首选、权重和低分预警贴进采购群，或点「打印」出 A4 评估表。

## 文件与数据

表格支持 `.xlsx`、`.xls`、`.csv`、`.tsv`；只读取第一个工作表。单表最多 20,000 行、10 MB。

输入资料在浏览器本机处理，不会通过本工具上传到服务器；点击外部反馈链接时会打开 GitHub。导出文件由使用者保管。当前版本不自动保存输入，关闭前请导出需要的结果。

## 使用范围

权重合计须为 100%，评分每项 0 到 100 分。综合分只反映权重设定，单项红警不会被高总分掩盖。

## 开发与许可

使用 Node.js 20 或更新版本运行 `npm test`。运行网页无需安装 Node.js 或其他依赖。

1.1.0 重做了界面与计算：结果随输入实时重算，演示数据标记在编辑后自动隐藏，新增 3 套跨市场预设和一步撤销，并补上 A4 白底打印。

个人与非商用免费，商用须联系 [tianchaodaxing@gmail.com](mailto:tianchaodaxing@gmail.com) 单独取得书面授权。详见 [许可全文](LICENSE)。

1.0.5 及以前的版本仍按发布时的许可使用。第三方表格库的许可见 [第三方声明](THIRD_PARTY_NOTICES.md)。

## 反馈与定制需求

[提交问题或定制需求](https://github.com/tianchaodaxing-beep/pandao-suppliers/issues)
