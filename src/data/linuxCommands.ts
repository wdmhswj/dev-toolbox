export type LinuxCategory =
  | 'files'
  | 'text'
  | 'process'
  | 'network'
  | 'disk'
  | 'users'
  | 'devops';

export interface LinuxCommand {
  name: string;
  category: LinuxCategory;
  summary: string;
  syntax: string;
  flags: { flag: string; desc: string }[];
  examples: { cmd: string; desc: string }[];
  tags: string[];
}

export const LINUX_CATEGORIES: { id: 'all' | LinuxCategory; label: string }[] = [
  { id: 'all', label: '全部命令' },
  { id: 'files', label: '文件与目录' },
  { id: 'text', label: '文本与日志' },
  { id: 'process', label: '进程与服务' },
  { id: 'network', label: '网络与防火墙' },
  { id: 'disk', label: '磁盘与归档' },
  { id: 'users', label: '用户与权限' },
  { id: 'devops', label: 'Docker & Git' },
];

export const LINUX_COMMANDS: LinuxCommand[] = [
  // 文件与目录
  {
    name: 'ls',
    category: 'files',
    summary: '列出目录内容及文件属性',
    syntax: 'ls [选项] [目录]',
    flags: [
      { flag: '-l', desc: '长格式显示权限、所有者、大小与修改时间' },
      { flag: '-a', desc: '显示以 . 开头的隐藏文件' },
      { flag: '-h', desc: '人性化单位显示文件大小 (K/M/G)' },
      { flag: '-t / -S', desc: '按修改时间 / 文件大小降序排序' },
    ],
    examples: [
      { cmd: 'ls -lah', desc: '详细列出所有文件（含隐藏文件与可读大小）' },
      { cmd: 'ls -lt | head -n 10', desc: '查看最近修改的前 10 个文件' },
    ],
    tags: ['目录', '列表', '文件'],
  },
  {
    name: 'find',
    category: 'files',
    summary: '按名称、类型、大小、时间递归查找文件并执行操作',
    syntax: 'find [路径] [条件] [动作]',
    flags: [
      { flag: '-name / -iname', desc: '按文件名匹配（-iname 忽略大小写）' },
      { flag: '-type f/d', desc: '仅查找普通文件 (f) 或目录 (d)' },
      { flag: '-size +100M', desc: '查找大于 100MB 的文件' },
      { flag: '-mtime +7', desc: '查找 7 天前修改的文件' },
    ],
    examples: [
      { cmd: 'find /var/log -name "*.log" -size +50M', desc: '查找 /var/log 下大于 50MB 的日志' },
      { cmd: 'find . -type f -mtime +30 -delete', desc: '删除当前目录 30 天前的旧文件' },
      { cmd: 'find . -name "*.ts" -exec grep -l "TODO" {} +', desc: '查找包含 TODO 的 TypeScript 文件' },
    ],
    tags: ['搜索', '查找', '清理'],
  },
  {
    name: 'rsync',
    category: 'files',
    summary: '高性能增量文件同步与远程备份工具',
    syntax: 'rsync [选项] 源路径 目标路径',
    flags: [
      { flag: '-a', desc: '归档模式（保留权限、符号链接、时间戳等）' },
      { flag: '-v / -P', desc: '详细输出 / 显示传输进度并支持断点续传' },
      { flag: '-z', desc: '传输过程中压缩数据' },
      { flag: '--delete', desc: '删除目标中源端不存在的文件（镜像同步）' },
    ],
    examples: [
      { cmd: 'rsync -avzP ./dist/ gcp-dev:/var/www/dev-toolbox/', desc: '增量同步本地构建目录到远程服务器' },
      { cmd: 'rsync -avz --delete --exclude=".git" src/ dst/', desc: '镜像同步并排除 .git 目录' },
    ],
    tags: ['同步', '备份', '部署', 'ssh'],
  },
  {
    name: 'cp / mv / rm',
    category: 'files',
    summary: '复制、移动/重命名与删除文件或目录',
    syntax: 'cp -r 源 目标 | mv 源 目标 | rm -rf 路径',
    flags: [
      { flag: '-r / -a', desc: '递归复制目录 / 保留属性归档复制' },
      { flag: '-i', desc: '覆盖或删除前交互确认' },
      { flag: '-f', desc: '强制执行，忽略不存在的文件提示' },
    ],
    examples: [
      { cmd: 'cp -a /etc/nginx /etc/nginx.bak', desc: '完整备份 Nginx 配置目录（保留权限）' },
      { cmd: 'mv app.log app.log.$(date +%F)', desc: '按当前日期归档重命名日志文件' },
    ],
    tags: ['复制', '移动', '删除'],
  },
  {
    name: 'ln',
    category: 'files',
    summary: '创建软链接（符号链接）或硬链接',
    syntax: 'ln -s 目标路径 链接名',
    flags: [
      { flag: '-s', desc: '创建符号链接（最常用）' },
      { flag: '-f', desc: '若目标链接已存在则覆盖' },
      { flag: '-n', desc: '防止指向目录的软链嵌套覆盖异常' },
    ],
    examples: [
      { cmd: 'ln -sfn /etc/nginx/sites-available/app /etc/nginx/sites-enabled/app', desc: '启用 Nginx 站点配置软链接' },
      { cmd: 'readlink -f /usr/bin/python3', desc: '追踪软链接指向的真实路径' },
    ],
    tags: ['软链接', '符号链接', 'nginx'],
  },
  {
    name: 'stat / tree',
    category: 'files',
    summary: '查看文件详细元数据（inode/时间）与树状目录结构',
    syntax: 'stat 文件 | tree -L 层级',
    flags: [
      { flag: 'tree -L 2', desc: '限制目录树显示深度为 2 层' },
      { flag: 'tree -I "node_modules"', desc: '忽略指定目录' },
      { flag: 'stat -c "%a %n"', desc: '输出文件八进制权限码与名称' },
    ],
    examples: [
      { cmd: 'stat /etc/passwd', desc: '查看文件精确权限、大小、atime/mtime/ctime' },
      { cmd: 'tree -L 2 -I "node_modules|.git"', desc: '查看项目两层目录结构' },
    ],
    tags: ['目录树', '元数据', 'inode'],
  },
  // 文本与日志
  {
    name: 'grep',
    category: 'text',
    summary: '基于正则表达式高效搜索文本内容',
    syntax: 'grep [选项] "模式" [文件或目录]',
    flags: [
      { flag: '-r / -R', desc: '递归搜索整个目录' },
      { flag: '-i', desc: '忽略大小写' },
      { flag: '-n', desc: '显示匹配行的行号' },
      { flag: '-E / -P', desc: '扩展正则 / Perl 正则' },
      { flag: '-C 3', desc: '同时显示匹配行前后各 3 行上下文' },
    ],
    examples: [
      { cmd: 'grep -rn "ERROR" /var/log/nginx/', desc: '递归搜索 Nginx 日志中的 ERROR 并显示行号' },
      { cmd: 'grep -Ev "^(#|$)" /etc/nginx/nginx.conf', desc: '过滤掉注释行和空行查看有效配置' },
    ],
    tags: ['搜索', '日志', '正则'],
  },
  {
    name: 'tail / head',
    category: 'text',
    summary: '查看文件开头或末尾内容，实时追踪滚动日志',
    syntax: 'tail -f -n 100 文件',
    flags: [
      { flag: '-n 50', desc: '显示最后/最前 50 行' },
      { flag: '-f / -F', desc: '实时追踪追加内容（-F 支持日志轮转重开）' },
    ],
    examples: [
      { cmd: 'tail -F /var/log/nginx/error.log', desc: '持续追踪 Nginx 错误日志（轮转不中断）' },
      { cmd: 'tail -n +2 data.csv | head -n 20', desc: '跳过表头查看第 2~21 行' },
    ],
    tags: ['日志', '实时', '查看'],
  },
  {
    name: 'awk',
    category: 'text',
    summary: '强大的按列文本处理、统计与报表生成语言',
    syntax: "awk -F'分隔符' '条件 { 动作 }' 文件",
    flags: [
      { flag: '-F', desc: '指定字段分隔符（默认空白字符）' },
      { flag: '$1, $NF', desc: '第 1 列与最后一列，$0 为整行' },
      { flag: 'NR / NF', desc: '当前行号 / 当前行列数' },
    ],
    examples: [
      { cmd: "awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -nr | head", desc: '统计 Nginx 访问量 Top 10 IP' },
      { cmd: "awk -F: '$3 >= 1000 {print $1, $6}' /etc/passwd", desc: '列出所有 UID >= 1000 的普通用户及家目录' },
    ],
    tags: ['列处理', '统计', '日志分析'],
  },
  {
    name: 'sed',
    category: 'text',
    summary: '流式文本替换、删除与批量编辑工具',
    syntax: "sed [选项] 's/旧/新/g' 文件",
    flags: [
      { flag: '-i / -i.bak', desc: '原地修改文件（建议加 .bak 自动备份）' },
      { flag: '-n', desc: '静默模式，常与 p 配合打印指定行' },
      { flag: '-E', desc: '启用扩展正则表达式' },
    ],
    examples: [
      { cmd: "sed -i.bak 's/8080/8443/g' config.yml", desc: '全局替换端口并保留 .bak 备份' },
      { cmd: "sed -n '10,25p' app.log", desc: '仅输出文件的第 10 至 25 行' },
    ],
    tags: ['替换', '流编辑', '批量修改'],
  },
  {
    name: 'sort / uniq / wc',
    category: 'text',
    summary: '文本排序、去重计数与行数/字节数统计',
    syntax: 'sort [选项] | uniq -c | wc -l',
    flags: [
      { flag: 'sort -n / -r / -h', desc: '按数值 / 倒序 / 人类可读大小排序' },
      { flag: 'uniq -c', desc: '合并相邻重复行并统计出现次数' },
      { flag: 'wc -l / -c', desc: '统计总行数 / 总字节数' },
    ],
    examples: [
      { cmd: 'du -sh * | sort -hr | head -n 10', desc: '按磁盘占用从大到小列出前 10 项' },
      { cmd: 'wc -l access.log', desc: '统计日志总行数' },
    ],
    tags: ['排序', '去重', '统计'],
  },
  {
    name: 'jq',
    category: 'text',
    summary: '命令行 JSON 解析、过滤与格式化神器',
    syntax: "jq '表达式' 文件",
    flags: [
      { flag: '-r', desc: '输出原始字符串（去除双引号）' },
      { flag: '-c', desc: '紧凑单行输出' },
      { flag: '.a.b[]', desc: '提取嵌套字段并展开数组' },
    ],
    examples: [
      { cmd: "curl -s https://api.github.com/repos/vitejs/vite | jq '{stars: .stargazers_count, license: .license.spdx_id}'", desc: '提取 API 响应中的指定字段' },
      { cmd: "jq -r '.items[] | [.id, .name] | @tsv' data.json", desc: '将 JSON 数组转为 TSV 表格' },
    ],
    tags: ['json', 'api', '解析'],
  },
  {
    name: 'xargs',
    category: 'text',
    summary: '将标准输入转为命令行参数，支持并发执行',
    syntax: '命令1 | xargs [选项] 命令2',
    flags: [
      { flag: '-I {}', desc: '自定义参数占位符' },
      { flag: '-P 4', desc: '最多 4 进程并行执行' },
      { flag: '-0', desc: '配合 find -print0 安全处理含空格文件名' },
    ],
    examples: [
      { cmd: 'find . -name "*.tmp" -print0 | xargs -0 rm -f', desc: '安全删除含空格的临时文件' },
      { cmd: 'cat urls.txt | xargs -P 5 -I {} curl -sI {}', desc: '5 并发批量检测 URL 状态' },
    ],
    tags: ['管道', '并发', '批处理'],
  },
  // 进程与服务
  {
    name: 'systemctl',
    category: 'process',
    summary: '管理 systemd 系统服务（启动、停止、自启、重载）',
    syntax: 'systemctl [start|stop|restart|reload|status|enable] 服务名',
    flags: [
      { flag: 'reload', desc: '平滑重载配置（如 nginx 不中断连接）' },
      { flag: 'enable --now', desc: '设置开机自启并立即启动' },
      { flag: 'daemon-reload', desc: '修改 .service 文件后重新加载 unit 定义' },
    ],
    examples: [
      { cmd: 'sudo systemctl reload nginx', desc: '平滑重载 Nginx 配置' },
      { cmd: 'systemctl list-units --type=service --state=running', desc: '查看所有运行中的系统服务' },
    ],
    tags: ['systemd', '服务', '守护进程'],
  },
  {
    name: 'journalctl',
    category: 'process',
    summary: '查询 systemd 服务日志与内核日志',
    syntax: 'journalctl -u 服务名 [选项]',
    flags: [
      { flag: '-u nginx', desc: '仅查看指定服务日志' },
      { flag: '-f', desc: '实时滚动跟踪日志' },
      { flag: '-n 100 / --since "1 hour ago"', desc: '查看最近 100 条 / 最近 1 小时日志' },
      { flag: '-p err', desc: '仅筛选错误及以上级别' },
    ],
    examples: [
      { cmd: 'sudo journalctl -u nginx -n 50 --no-pager', desc: '查看 Nginx 最近 50 行日志' },
      { cmd: 'sudo journalctl -u x-ui -f', desc: '实时跟踪 x-ui 服务日志' },
    ],
    tags: ['日志', 'systemd', '排障'],
  },
  {
    name: 'ps / kill / pkill',
    category: 'process',
    summary: '查看系统进程快照并向进程发送终止/重载信号',
    syntax: 'ps aux | grep 关键词 ; kill -15 PID',
    flags: [
      { flag: 'ps aux / ps -ef', desc: '列出所有进程完整命令行与资源占用' },
      { flag: 'kill -15 (TERM)', desc: '优雅终止进程（默认信号，优先使用）' },
      { flag: 'kill -9 (KILL)', desc: '强制立即杀死无响应进程' },
    ],
    examples: [
      { cmd: 'ps aux --sort=-%mem | head -n 10', desc: '按内存占用排行查看前 10 个进程' },
      { cmd: 'pkill -f "node server.js"', desc: '按命令行匹配终止进程' },
    ],
    tags: ['进程', '内存', '终止'],
  },
  {
    name: 'top / htop / free',
    category: 'process',
    summary: '实时监控 CPU、负载、内存与 Swap 使用情况',
    syntax: 'top | free -h | uptime',
    flags: [
      { flag: 'free -h', desc: '以人类可读单位查看可用内存（重点关注 available）' },
      { flag: 'top -o %MEM', desc: '按内存排序启动 top' },
    ],
    examples: [
      { cmd: 'free -h && uptime', desc: '快速检查内存余量与 1/5/15 分钟系统负载' },
      { cmd: 'top -bn1 | head -n 20', desc: '非交互模式抓取一次系统资源摘要' },
    ],
    tags: ['监控', 'cpu', '内存', '负载'],
  },
  {
    name: 'lsof',
    category: 'process',
    summary: '列出进程打开的文件、目录与网络端口',
    syntax: 'lsof -i :端口 | lsof +D 目录',
    flags: [
      { flag: '-i :8443', desc: '查看占用 8443 端口的进程' },
      { flag: '-p PID', desc: '查看某进程打开的所有文件句柄' },
      { flag: '+L1', desc: '查找已删除但仍被进程占用磁盘空间的文件' },
    ],
    examples: [
      { cmd: 'sudo lsof -i :443', desc: '查清哪个进程占用了 443 端口' },
      { cmd: 'sudo lsof +L1', desc: '排查 df 显示磁盘满但 du 找不到的幽灵文件' },
    ],
    tags: ['端口', '文件句柄', '排障'],
  },
  {
    name: 'tmux',
    category: 'process',
    summary: '终端复用器，SSH 断线后会话依然在后台保持运行',
    syntax: 'tmux new -s 会话名 | tmux attach -t 会话名',
    flags: [
      { flag: 'Ctrl+b d', desc: '分离当前会话（程序继续后台跑）' },
      { flag: 'tmux ls', desc: '列出所有活跃会话' },
      { flag: 'Ctrl+b % / "', desc: '左右 / 上下分屏' },
    ],
    examples: [
      { cmd: 'tmux new -s deploy', desc: '新建名为 deploy 的持久终端会话' },
      { cmd: 'tmux attach -t deploy', desc: '重新连接到之前的会话' },
    ],
    tags: ['终端', '后台', 'ssh'],
  },
  {
    name: 'crontab',
    category: 'process',
    summary: '管理用户级周期性定时任务',
    syntax: 'crontab -e（编辑）| crontab -l（查看）',
    flags: [
      { flag: '-e', desc: '编辑当前用户的定时任务表' },
      { flag: '-l', desc: '列出当前所有定时任务' },
      { flag: '分 时 日 月 周', desc: '5 字段时间表达式' },
    ],
    examples: [
      { cmd: '0 3 * * * /usr/bin/certbot renew --quiet', desc: '每天凌晨 3 点自动检查并续期 SSL 证书' },
      { cmd: '*/5 * * * * /opt/scripts/healthcheck.sh >> /var/log/hc.log 2>&1', desc: '每 5 分钟执行健康检查并记录输出' },
    ],
    tags: ['定时任务', 'cron', '计划任务'],
  },
  // 网络与防火墙
  {
    name: 'ss',
    category: 'network',
    summary: '现代高速 Socket / 端口监听查询工具（替代 netstat）',
    syntax: 'ss -tlnp',
    flags: [
      { flag: '-t / -u', desc: '显示 TCP / UDP 连接' },
      { flag: '-l', desc: '仅显示正在监听 (LISTEN) 的端口' },
      { flag: '-n', desc: '以数字显示端口号与 IP（不反查域名）' },
      { flag: '-p', desc: '显示对应的进程名与 PID（需 sudo 看全部）' },
    ],
    examples: [
      { cmd: 'sudo ss -tlnp', desc: '列出本机所有 TCP 监听端口及对应进程' },
      { cmd: 'ss -s', desc: '统计当前系统各状态 TCP 连接总数' },
    ],
    tags: ['端口', 'tcp', '监听', 'netstat'],
  },
  {
    name: 'curl',
    category: 'network',
    summary: '命令行 HTTP/HTTPS 请求调试、测速与接口测试工具',
    syntax: 'curl [选项] URL',
    flags: [
      { flag: '-I', desc: '仅获取 HTTP 响应头' },
      { flag: '-v', desc: '显示完整 TLS 握手与请求/响应详情' },
      { flag: '-L', desc: '自动跟随 301/302 重定向' },
      { flag: '--resolve', desc: '指定域名解析到特定 IP 进行源站直连测试' },
    ],
    examples: [
      { cmd: 'curl -I https://tools.yuanqiyuanluo.top', desc: '检查 HTTPS 站点状态码与响应头' },
      { cmd: 'curl -s -o /dev/null -w "DNS:%{time_namelookup}s TLS:%{time_appconnect}s Total:%{time_total}s\\n" https://example.com', desc: '分段测量 DNS、TLS 与总耗时' },
    ],
    tags: ['http', 'https', '接口', '调试'],
  },
  {
    name: 'ufw',
    category: 'network',
    summary: 'Debian / Ubuntu 简洁易用的防火墙管理工具',
    syntax: 'sudo ufw allow 端口/协议',
    flags: [
      { flag: 'status numbered', desc: '带编号查看所有防火墙规则' },
      { flag: 'allow / deny', desc: '放行或拒绝指定端口' },
      { flag: 'delete 编号', desc: '按规则编号精确删除' },
    ],
    examples: [
      { cmd: 'sudo ufw allow 8443/tcp && sudo ufw status numbered', desc: '放行 TCP 8443 并检查规则列表' },
      { cmd: 'sudo ufw allow from 1.2.3.4 to any port 22', desc: '仅允许指定 IP 访问 SSH' },
    ],
    tags: ['防火墙', '安全', '端口'],
  },
  {
    name: 'ssh / scp',
    category: 'network',
    summary: '安全远程登录、端口转发隧道与加密文件传输',
    syntax: 'ssh -L 本地端口:目标:远程端口 主机',
    flags: [
      { flag: '-L', desc: '本地端口转发（访问远程内网服务如 127.0.0.1:2053）' },
      { flag: '-D', desc: '开启本地 SOCKS5 动态代理' },
      { flag: '-N -f', desc: '仅建立隧道不执行远程命令并后台运行' },
    ],
    examples: [
      { cmd: 'ssh -L 8080:127.0.0.1:2053 gcp-dev', desc: '将远程本机 2053 端口安全映射到本地 8080' },
      { cmd: 'scp -r ./dist gcp-dev:/tmp/dist', desc: '通过 SSH 递归上传目录' },
    ],
    tags: ['远程', '隧道', '转发', '传输'],
  },
  {
    name: 'dig / ip',
    category: 'network',
    summary: 'DNS 解析排查（dig）与网卡/路由信息查询（ip）',
    syntax: 'dig +short 域名 A | ip addr',
    flags: [
      { flag: 'dig +short', desc: '仅输出简洁解析结果' },
      { flag: 'dig @1.1.1.1', desc: '指定 DNS 服务器查询' },
      { flag: 'ip -br a', desc: '简洁一行展示每个网卡的 IP 地址' },
    ],
    examples: [
      { cmd: 'dig +short tools.yuanqiyuanluo.top A', desc: '查询域名的 IPv4 A 记录' },
      { cmd: 'ip route show', desc: '查看默认网关与系统路由表' },
    ],
    tags: ['dns', '网卡', '路由'],
  },
  {
    name: 'tcpdump',
    category: 'network',
    summary: '命令行网络抓包与协议诊断工具',
    syntax: 'sudo tcpdump -i any port 端口 -nn',
    flags: [
      { flag: '-i any', desc: '监听所有网卡流量' },
      { flag: '-nn', desc: '不解析主机名和端口服务名（加速输出）' },
      { flag: '-w dump.pcap', desc: '保存为 pcap 文件供 Wireshark 分析' },
    ],
    examples: [
      { cmd: 'sudo tcpdump -i any port 8443 -nn -c 50', desc: '抓取 8443 端口的 50 个数据包' },
    ],
    tags: ['抓包', '网络排查', 'pcap'],
  },
  // 磁盘与归档
  {
    name: 'df / du',
    category: 'disk',
    summary: '查看分区磁盘空间（df）与目录体积统计（du）',
    syntax: 'df -h | du -sh *',
    flags: [
      { flag: 'df -hT', desc: '显示文件系统类型及可读容量' },
      { flag: 'df -i', desc: '检查 inode 使用率（防小文件耗尽 inode）' },
      { flag: 'du -h --max-depth=1', desc: '统计当前目录下一级子目录大小' },
    ],
    examples: [
      { cmd: 'df -hT /', desc: '查看根分区剩余空间与文件系统类型' },
      { cmd: 'sudo du -h --max-depth=1 /var | sort -hr', desc: '排查 /var 下哪个目录占空间最多' },
    ],
    tags: ['磁盘', '空间', '清理'],
  },
  {
    name: 'tar',
    category: 'disk',
    summary: '打包与解压 .tar.gz / .tar.xz / .tar.zst 归档文件',
    syntax: 'tar -czvf 包名.tar.gz 目录 | tar -xzvf 包名.tar.gz',
    flags: [
      { flag: '-c / -x', desc: '创建归档 / 解压归档' },
      { flag: '-z / -J', desc: '使用 gzip (.gz) / xz (.xz) 压缩' },
      { flag: '-C 目标目录', desc: '解压到指定目录' },
      { flag: '-t', desc: '仅预览压缩包内文件列表不解压' },
    ],
    examples: [
      { cmd: 'tar -czvf backup-$(date +%F).tar.gz /var/www/dev-toolbox', desc: '压缩备份网站目录' },
      { cmd: 'tar -xzvf release.tar.gz -C /opt/app', desc: '解压至 /opt/app 目录' },
    ],
    tags: ['压缩', '解压', '备份'],
  },
  // 用户与权限
  {
    name: 'chmod / chown',
    category: 'users',
    summary: '修改文件/目录访问权限（chmod）与所有者/属组（chown）',
    syntax: 'chmod 644 文件 | chown -R 用户:组 目录',
    flags: [
      { flag: '755 / 644', desc: '目录/可执行文件常用 755；普通文件常用 644' },
      { flag: '600', desc: '私钥/敏感配置标准权限（仅属主可读写）' },
      { flag: '-R', desc: '递归应用到子目录和所有文件' },
    ],
    examples: [
      { cmd: 'chmod 600 ~/.ssh/id_ed25519', desc: '设置 SSH 私钥为安全权限' },
      { cmd: 'sudo chown -R www-data:www-data /var/www/dev-toolbox', desc: '将网站目录归属设置为 Nginx 运行用户' },
    ],
    tags: ['权限', '安全', '属主'],
  },
  {
    name: 'sudo / id / passwd',
    category: 'users',
    summary: '提权执行、查询当前用户身份/所属组与修改密码',
    syntax: 'sudo -i | id | sudo visudo',
    flags: [
      { flag: 'sudo -u www-data', desc: '以指定用户身份执行命令' },
      { flag: 'sudo -l', desc: '查看当前用户拥有的 sudo 权限范围' },
    ],
    examples: [
      { cmd: 'id && sudo -l', desc: '确认当前用户组与 sudo 权限配置' },
      { cmd: 'sudo usermod -aG docker $USER', desc: '将当前用户加入 docker 用户组' },
    ],
    tags: ['用户', '提权', '权限'],
  },
  // Docker & Git
  {
    name: 'docker / compose',
    category: 'devops',
    summary: '容器生命周期管理、日志查看与镜像清理高频命令',
    syntax: 'docker compose up -d | docker logs -f 容器',
    flags: [
      { flag: 'ps -a', desc: '列出所有容器（含已停止）' },
      { flag: 'exec -it 容器 sh', desc: '进入运行中容器交互终端' },
      { flag: 'system prune -af', desc: '清理未使用的镜像、容器与构建缓存' },
    ],
    examples: [
      { cmd: 'docker compose up -d --build', desc: '重新构建并后台启动编排服务' },
      { cmd: 'docker logs -f --tail 100 my-app', desc: '查看容器最后 100 行并实时跟踪' },
    ],
    tags: ['容器', 'docker', '部署'],
  },
  {
    name: 'git',
    category: 'devops',
    summary: '代码版本管理、分支切换、差异审阅与撤销高频命令',
    syntax: 'git status | git log --oneline -n 10',
    flags: [
      { flag: 'log --oneline --graph', desc: '简洁树状展示提交历史' },
      { flag: 'diff --stat', desc: '查看改动文件及增删行数统计' },
      { flag: 'stash / stash pop', desc: '暂存未提交修改 / 恢复暂存' },
    ],
    examples: [
      { cmd: 'git log --oneline --graph --decorate -n 15', desc: '可视化查看最近 15 条提交树' },
      { cmd: 'git reset --soft HEAD~1', desc: '撤销最近一次 commit 但保留代码改动在暂存区' },
    ],
    tags: ['版本控制', 'git', '代码'],
  },
];
