# QD-Sources

QD-iOS 影视模块的采集站源清单。App 内「源管理 → 数据源订阅 → 拉取最新源」会从这里拉取。

## 更新源

直接编辑 `media_sources.json` 的 `sources` 数组，push 到默认分支即可。用户在 App 里点一次「拉取最新源」就能拿到，不需要重装 App 或等发版。

## 数据格式

```json
{
  "version": 1,
  "updated": "2026-12-08",
  "sources": [
    {
      "key": "builtin_dytt",
      "name": "电影天堂",
      "url": "https://caiji.dyttzyapi.com/api.php/provide/vod",
      "detail": null,
      "isAdult": false,
      "enabled": true,
      "origin": "builtin"
    }
  ]
}
```

| 字段 | 说明 |
| --- | --- |
| `key` | 唯一标识。`builtin_` 前缀的源，用户主动删除后不会被重新补回 |
| `name` | 显示名称 |
| `url` | Apple CMS API 根地址，形如 `https://example.com/api.php/provide/vod` |
| `detail` | 部分源需要爬详情页时填，一般为 `null` |
| `isAdult` | 成人标记，为 `true` 时受 App 内「成人内容过滤」控制 |
| `enabled` | 是否默认参与搜索。**注意**：拉取时保留用户本地的开关，不覆盖 |
| `origin` | 固定填 `builtin` |

## 合并规则（App 侧）

- 按 `url` 合并：同 URL 更新名称/详情/成人标记，但保留用户本地的开关
- 用户主动删除过的 `builtin_` 源不会被重新加回
- 用户自己添加的源不受影响
