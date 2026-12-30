"""Python 3.10+ · 按游标读取一页收件缓存，仅显示计数和续读信息。"""

import argparse
import json
import os
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    """只向原 API 地址发送令牌。"""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def read_page(url, token):
    request = Request(url, headers={"Authorization": f"Bearer {token}"})
    with build_opener(NoRedirect).open(request, timeout=30) as response:
        result = json.load(response)
    if result["code"] != 0:
        raise ValueError("API error")
    return result["data"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--read", action="store_true", help="实际读取 / Fetch one page")
    parser.add_argument("--after", help="上次返回的 cursor / Previous cursor")
    args = parser.parse_args()
    params = {"limit": 20}
    if args.after is not None:
        if not args.after.strip():
            parser.error("--after 不能为空 / Empty cursor")
        params["after"] = args.after.strip()
    url = "https://api.didiwei.net/api/messages?" + urlencode(params)
    if not args.read:
        print("仅预览 / Preview only · GET", url)
        return 0

    token = os.getenv("DIDIWEI_TOKEN", "").strip()
    if not token:
        sys.exit("请设置 DIDIWEI_TOKEN / Token required")
    try:
        page = read_page(url, token)
        summary = {
            "count": len(page["items"]),
            "cursor": page["cursor"],
            "hasMore": page["hasMore"],
            "gap": page["gap"],
        }
    except HTTPError as error:
        print(f"HTTP {error.code}", file=sys.stderr)
        if error.code == 409:
            print("检查微信账号及游标，记录可能不完整 / Check account and cursor.", file=sys.stderr)
        return 1
    except (URLError, OSError, ValueError, KeyError, TypeError):
        sys.exit("请求失败或响应格式异常 / Request failed or unexpected response")

    print(json.dumps(summary, ensure_ascii=False))
    if summary["gap"]:
        print("缓存存在缺口 / Some messages may be missing.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
