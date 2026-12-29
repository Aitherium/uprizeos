'use strict'

const Module = require('node:module')
const path = require('node:path')

const ROOT = path.resolve(__dirname, '..')
const SRC_DIST = path.join(ROOT, '.test-dist', 'src')

const nextServerStub = {
  NextRequest: class NextRequest {
    constructor(url, init = {}) {
      this.url = url
      this.method = init.method || 'GET'
      this.headers = new Headers(init.headers || {})
      this._body = init.body
    }
    async json() {
      if (typeof this._body === 'string') return JSON.parse(this._body)
      return this._body || {}
    }
  },
  NextResponse: {
    json(body, init = {}) {
      return new Response(JSON.stringify(body), {
        status: init.status || 200,
        headers: {
          'content-type': 'application/json',
          ...(init.headers || {}),
        },
      })
    },
  },
}

const origResolve = Module._resolveFilename
Module._resolveFilename = function patchedResolve(request, parent, isMain, options) {
  if (request.startsWith('@/')) {
    const mapped = path.join(SRC_DIST, request.slice(2))
    return origResolve.call(this, mapped, parent, isMain, options)
  }
  return origResolve.call(this, request, parent, isMain, options)
}

const origLoad = Module._load
Module._load = function patchedLoad(request, parent, isMain) {
  if (request === 'next/server') {
    return nextServerStub
  }
  return origLoad.call(this, request, parent, isMain)
}
