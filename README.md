# VeriSim 中文工作台

可在浏览器中编辑、仿真和综合 Verilog 工程。运行和自动保存均在访问者的浏览器内完成。本站随包提供 Icarus Verilog、CodeMirror、Yosys 和绘图库。

- “Run”运行仿真，“Stop”中止任务。波形页支持双游标、总线展开和 VCD 下载。
- 综合支持 RTL、通用门级和 iCE40 技术映射。ZIP 可在不同设备间转移工程。
- RTL 电路图点击器件可查看关联源码、跳转到对应行，层级模块支持进入子模块并返回上级。
- 设置中可开关实时语法检查；编辑暂停后仅后台编译，红色和黄色波浪线标记错误和警告，点击编辑栏的状态按钮查看诊断。
- 网页入口为根目录的 index.html。使用普通静态 HTTP 服务或 GitHub Pages 访问。

本版基于 [senolgulgonul/verisim 的提交 3006b77](https://github.com/senolgulgonul/verisim/tree/3006b77269aede691484a541d8673e8d2201ea0a)。Icarus 使用[上游对应源码](https://github.com/steveicarus/iverilog/tree/c7530db)，本仓库 build 目录提供构建脚本与补丁。补充教学示例来自[同一作者的 Verilog 示例仓库](https://github.com/senolgulgonul/verilog)。许可证见 LICENSE 和 vendor 中各项目的许可文件。

## 完整离线模式（可选）

设置 → 完整离线模式 → 下载 / 更新离线资源，可校验并缓存所有内置资源。准备完毕后可断网使用内置功能。外部源码链接仍需联网。关闭离线模式不会删除工程。更新站点文件后执行 `node build/update-offline.mjs` 重新生成清单。
