// Everything a visitor can read. An object is a directory, a string is a file.
// An array is a download: [path next to index.html]. A URL is fetched when someone reads it;
// its host must allow cross-origin requests and be in connect-src in nginx.conf.
// "# " starts a heading; [text](url) and bare URLs become links.
const FILES = {
  'about.md': `
# Christian DiRubbio
I'm a software engineer at AWS, working on Kubernetes networking for EKS.
Outside work I run a small cluster in my closet, where this page is hosted.
`,
  'contact.md': `
# Contact
GitHub   https://github.com/cdirubbio
Email    me@chrdir.com
`,
  'resume.pdf': ['resume.pdf'],
  projects: {
    'kubectl-ekslogs.md': `
# kubectl-ekslogs
A kubectl plugin that collects log bundles from EKS nodes, without SSH:

  kubectl ekslogs ip-10-0-1-42.ec2.internal

I wrote it for my own clusters. The node agent could only upload logs to S3, so I first [added a way to keep them on the node](https://github.com/aws/eks-node-monitoring-agent/pull/58), where kubectl can fetch them. Then I [contributed the plugin](https://github.com/aws/eks-node-monitoring-agent/pull/69) to the AWS repo, where it lives now.

[Source](https://github.com/aws/eks-node-monitoring-agent/tree/main/tools/kubectl-ekslogs)
`,
    'this-site.md': `
# This site
A small shell in plain JavaScript, served by nginx on my homelab.
[Source and manifests](https://github.com/cdirubbio/homelab/tree/main/clusters/homelab/site)
`,
  },
  homelab: {
    'README.md': `
# Homelab
Six k3s nodes across two Proxmox hosts in my closet.

Network   Cilium
Storage   Longhorn
Deploys   Flux, from Git

[Homelab repo](https://github.com/cdirubbio/homelab)
[How it's set up, and how it got here](https://docmost.dirubbio.com/share/gprpwrqint/p/homelab-setup-EiV6H27C0Q)
`,
    'route.txt': `
# How your request reached this page
Your browser
 │  HTTPS
Cloudflare
 │  outbound tunnel
cloudflared
 │  plain HTTP inside the cluster
Service
 │  Cilium picks a pod in eBPF
nginx, in a pod in my closet
`,
  },
  '.zshrc': new URL('https://raw.githubusercontent.com/cdirubbio/dotfiles/main/.zshrc'),
  '.hidden': `
You ran ls -a. We'd get along.
`,
};
