// Test-only instrumentation. Record route templates and HTTP statuses, never IDs or request data.
const fs = require('node:fs')
const { Route } = require('express')
const path = require('node:path')
const out = path.resolve(__dirname, '../build/website-eval')
fs.mkdirSync(out, {recursive:true})
const name = process.env.QA_RUN || 'api'
const original = Route.prototype.dispatch
Route.prototype.dispatch = function (req, res, next) {
  const template = [].concat(this.path).find(p => new RegExp('^'+p.replace(/:\w+/g,'[^/]+')+'/?$','i').test(req.path))
  const key = req.method+' '+(req.baseUrl+template).replace(/\/$/,'')
  if (template && key.includes(' /api/')) res.once('finish', () => {
    fs.appendFileSync(path.join(out,name+'.tsv'),key+'\t'+res.statusCode+'\n')
  })
  return original.call(this, req, res, next)
}
module.exports = out
