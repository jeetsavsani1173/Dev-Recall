/* Dev Recall — Deep Learning interview cheat sheet.
   Sources consulted: PyTorch 2.x docs (torch.nn, torch.optim, torch.amp, autograd notes,
   init, lr_scheduler), Goodfellow/Bengio/Courville "Deep Learning", CS231n notes, original
   papers (He et al. ResNet & He init, Glorot & Bengio, Kingma & Ba Adam, Loshchilov & Hutter
   AdamW, Ioffe & Szegedy BatchNorm, Ba et al. LayerNorm, Hochreiter LSTM, Vaswani attention),
   and common question lists (GeeksforGeeks, InterviewBit, roadmap.sh, GitHub DL interview repos).
   Written in our own words. Every snippet with `out` is executed by tools/check.mjs and must
   print exactly that output. PyTorch snippets are shown without output (not installed here). */
DR.register({
  id: "deep-learning",
  module: "ai",
  title: "Deep Learning",
  sub: "Neurons, backprop, optimisers, regularisation, CNNs, RNNs and PyTorch training",
  lang: "py",
  intro: "Deep learning interviews check that you understand **why** networks train, not just how to call a library. Expect questions on backpropagation and the chain rule, activations and vanishing gradients, losses, optimisers like Adam vs AdamW, regularisation, normalisation, CNN shapes and RNN gates, plus practical PyTorch: the training loop, `model.eval()` vs `torch.no_grad()`, and how to debug a loss that will not go down. Read the 15-minute revision first; the pure-Python demos show the maths with real numbers.",
  quick: [
    "A **neuron** computes `activation(w·x + b)`. A **perceptron** uses a step function and can only learn linearly separable data, so it cannot learn XOR.",
    "Without a **non-linear activation**, any stack of linear layers collapses into one linear layer. Non-linearity is what gives depth its power.",
    "**Universal approximation**: one hidden layer with enough units can approximate any continuous function on a bounded domain. Depth makes this far more parameter-efficient.",
    "Losses: **MSE** for regression, **cross-entropy** (softmax + negative log-likelihood) for multi-class, **BCE** (sigmoid) for binary or multi-label. PyTorch `CrossEntropyLoss` takes **raw logits**.",
    "**Backprop** = chain rule applied backwards over the computational graph, reusing upstream gradients. Cost is about 2x the forward pass.",
    "Sigmoid's derivative is at most **0.25**, so deep sigmoid nets get **vanishing gradients**. Fixes: ReLU family, He/Xavier init, normalisation, residual connections, LSTM gates.",
    "**Xavier/Glorot** init (variance ≈ 2/(fan_in+fan_out)) suits tanh/sigmoid. **He/Kaiming** init (variance 2/fan_in) suits ReLU.",
    "**Adam** = momentum (1st moment) + RMSProp (2nd moment) + bias correction. **AdamW** decouples weight decay from the gradient update, which is the correct way to regularise with Adam.",
    "Typical recipe: AdamW, **linear warmup then cosine decay**, mini-batches of 32–512, gradient clipping for RNNs/transformers.",
    "1 **epoch** = one pass over the data. **Iterations per epoch** = ceil(N / batch_size). One iteration = one optimiser step.",
    "**Dropout** randomly zeroes activations in training and scales the rest by 1/(1−p) (inverted dropout); it is off in `eval()`.",
    "**BatchNorm** normalises each feature across the batch (needs running stats at inference). **LayerNorm** normalises across features of one sample (used in transformers and RNNs).",
    "Conv output size: **⌊(N + 2P − K) / S⌋ + 1**. Two stacked 3x3 convs see a 5x5 receptive field with fewer parameters than one 5x5.",
    "**ResNet** skip connections compute `x + F(x)`, giving gradients a direct path and making 100+ layer nets trainable.",
    "**LSTM** has forget, input and output gates plus a cell state; **GRU** merges them into update and reset gates. Attention lets a decoder look at every encoder state instead of one fixed vector.",
    "PyTorch loop: `zero_grad → forward → loss → backward → step`. Use `model.eval()` + `torch.no_grad()` (or `inference_mode`) for evaluation; they do different things."
  ],
  groups: [
    {
      g: "Neural network basics",
      items: [
        {
          id: "neuron-perceptron", t: "Neuron & perceptron", level: "basic",
          tldr: "A neuron is a weighted sum plus bias passed through an activation. The perceptron is the simplest version with a step function.",
          points: [
            "An artificial **neuron** computes `z = w·x + b`, then `a = f(z)`. The weights scale each input, the **bias** shifts the decision boundary away from the origin.",
            "The **perceptron** (Rosenblatt, 1958) uses a step activation and the update rule `w += lr * (y − ŷ) * x`. It only changes weights when it makes a mistake.",
            "The **perceptron convergence theorem**: if the data is linearly separable, the rule finds a separating line in a finite number of updates.",
            "A single perceptron draws one straight line (hyperplane). It **cannot learn XOR**; this limit (Minsky & Papert, 1969) helped cause the first AI winter.",
            "Modern neurons replace the step with a **differentiable** activation (sigmoid, ReLU) so we can train with gradients instead of the perceptron rule.",
            "Logistic regression is exactly one neuron with a sigmoid activation and BCE loss."
          ],
          code: {
            title: "Perceptron learning the AND gate",
            src: `def step(z):
    return 1 if z >= 0 else 0

data = [((0, 0), 0), ((0, 1), 0), ((1, 0), 0), ((1, 1), 1)]
w, b, lr = [0.0, 0.0], 0.0, 0.1

for epoch in range(1, 21):
    mistakes = 0
    for (x1, x2), y in data:
        err = y - step(w[0] * x1 + w[1] * x2 + b)
        if err:                       # update only on a mistake
            mistakes += 1
            w[0] += lr * err * x1
            w[1] += lr * err * x2
            b += lr * err
    if mistakes == 0:
        print("converged in epoch", epoch)
        break

print("w =", [round(v, 2) for v in w], "b =", round(b, 2))
print("predictions:", [step(w[0] * a + w[1] * c + b) for (a, c), _ in data])`,
            out: `converged in epoch 4
w = [0.2, 0.1] b = -0.2
predictions: [0, 0, 0, 1]`
          },
          tips: [
            "Do not forget the bias. Without it every decision boundary must pass through the origin.",
            "The perceptron rule has no notion of confidence. It stops at the first separating line, not the best one (that is what SVMs add)."
          ],
          qa: [
            ["What is a perceptron and what are its limits?", "A **perceptron** is a single neuron with a step activation: it outputs 1 if `w·x + b ≥ 0`, else 0. It is trained with the perceptron rule, which nudges weights only on mistakes.\nIts limit is that it can only separate classes with **one straight line**. XOR is not linearly separable, so one perceptron cannot learn it. Stacking neurons with non-linear activations (an MLP) fixes this."],
            ["Why do we need a bias term?", "The **bias** lets the neuron shift its activation threshold. Without it, `w·x = 0` forces the decision boundary through the origin, which is a needless restriction. It is like the intercept in linear regression."],
            ["How is logistic regression related to a neural network?", "Logistic regression is **a single neuron** with a sigmoid activation, trained with binary cross-entropy. A neural network stacks many such units with hidden layers so it can learn non-linear boundaries."]
          ]
        },
        {
          id: "mlp", t: "MLP, depth & universal approximation", level: "basic",
          tldr: "A multi-layer perceptron stacks fully connected layers with non-linear activations, which lets it model non-linear functions such as XOR.",
          points: [
            "An **MLP** (feed-forward net) has an input layer, one or more **hidden layers** and an output layer. Each layer computes `h = f(W h_prev + b)`.",
            "The **forward pass** is just these matrix multiplies and activations applied layer by layer to produce a prediction.",
            "**Universal approximation theorem**: a network with one hidden layer and a suitable non-linear activation can approximate any continuous function on a compact set, given enough units. It says nothing about how to find the weights or how many units you need.",
            "**Depth beats width** in practice: deep nets build features hierarchically (edges → shapes → objects) and some functions need exponentially many units if you only have one layer.",
            "Parameter count of a dense layer = `in * out + out` (weights plus biases).",
            "Two hidden ReLU units are enough to solve XOR, as the demo shows."
          ],
          table: {
            title: "Shallow vs deep networks",
            head: ["Aspect", "Wide & shallow", "Deep"],
            rows: [
              ["Expressive power", "Universal in theory", "Universal, with far fewer units for many functions"],
              ["Features", "Learned in one step", "Hierarchical, reused across layers"],
              ["Training", "Easier gradients", "Needs good init, normalisation, residuals"],
              ["Typical use", "Small tabular problems", "Vision, speech, language"]
            ]
          },
          code: {
            title: "Two ReLU hidden units solve XOR",
            src: `def relu(z):
    return max(0.0, z)

def xor_net(x1, x2):
    h1 = relu(1.0 * x1 + 1.0 * x2 + 0.0)   # how many inputs are on
    h2 = relu(1.0 * x1 + 1.0 * x2 - 1.0)   # on only when both are on
    return 1.0 * h1 - 2.0 * h2             # output layer

for a in (0.0, 1.0):
    for b in (0.0, 1.0):
        print(int(a), int(b), "->", xor_net(a, b))`,
            out: `0 0 -> 0.0
0 1 -> 1.0
1 0 -> 1.0
1 1 -> 0.0`
          },
          tips: [
            "Universal approximation is an existence result. It does not promise that gradient descent will find the weights, or that the model will generalise.",
            "When asked to count parameters, remember the biases."
          ],
          qa: [
            ["What does the universal approximation theorem say, and what does it not say?", "It says a feed-forward network with **one hidden layer** and a non-linear activation can approximate any continuous function on a bounded domain as closely as you like, if it has enough hidden units.\nIt does **not** say how many units you need (it can be exponential), that gradient descent will find those weights, or that the result will generalise to new data."],
            ["Why use deep networks instead of one very wide layer?", "Depth lets the network **reuse features**: early layers learn simple patterns and later layers combine them. Many functions need exponentially fewer parameters with depth. Deep nets also generalise better in practice on images, audio and text."],
            ["How many parameters does a 784 → 128 → 10 MLP have?", "First layer: 784 × 128 + 128 = 100,480. Second layer: 128 × 10 + 10 = 1,290. Total **101,770**."]
          ]
        },
        {
          id: "activations", t: "Activation functions & why non-linearity", level: "basic",
          tldr: "Activations add non-linearity. ReLU is the default for hidden layers, GELU dominates transformers, and softmax/sigmoid turn outputs into probabilities.",
          points: [
            "Without non-linearity, `W2(W1 x) = (W2 W1) x`: the whole network is **one linear map**, no matter how deep.",
            "**Sigmoid** squashes to (0, 1); good for binary outputs, bad in hidden layers because it saturates and is not zero-centred.",
            "**Tanh** squashes to (−1, 1) and is zero-centred, but still saturates. Its max derivative is 1 (sigmoid's is 0.25).",
            "**ReLU** `max(0, z)` is cheap and does not saturate for positive inputs. Risk: **dying ReLU**, where a unit's input stays negative and its gradient is always 0.",
            "**Leaky ReLU** keeps a small slope (e.g. 0.01) for negatives. **GELU** `z·Φ(z)` is a smooth ReLU used in BERT/GPT. **SiLU/Swish** `z·σ(z)` is similar.",
            "**Softmax** turns a vector of logits into a probability distribution that sums to 1. Use it on the output for single-label multi-class problems."
          ],
          table: {
            title: "Activation cheat table",
            head: ["Function", "Range", "Where used", "Main issue"],
            rows: [
              ["Sigmoid", "(0, 1)", "Binary / multi-label output, LSTM gates", "Saturates, max grad 0.25"],
              ["Tanh", "(−1, 1)", "RNN hidden state, LSTM candidate", "Saturates at large |z|"],
              ["ReLU", "[0, ∞)", "Default hidden layer (CNNs, MLPs)", "Dying units"],
              ["Leaky ReLU", "(−∞, ∞)", "When dying ReLU is a problem, GANs", "Extra hyperparameter"],
              ["GELU / SiLU", "≈(−0.17, ∞) / ≈(−0.28, ∞)", "Transformers, modern CNNs", "A bit slower to compute"],
              ["Softmax", "(0, 1), sums to 1", "Multi-class output", "Overflows if not max-shifted"]
            ]
          },
          code: {
            title: "Activation values in plain Python",
            src: `import math

def sigmoid(z): return 1 / (1 + math.exp(-z))
def relu(z): return max(0.0, z)
def leaky_relu(z, a=0.01): return z if z > 0 else a * z
def gelu(z): return 0.5 * z * (1 + math.erf(z / math.sqrt(2)))   # exact GELU

print(f"{'z':>5} {'sigmoid':>8} {'tanh':>7} {'relu':>5} {'leaky':>7} {'gelu':>7}")
for z in (-3.0, -1.0, 0.0, 1.0, 3.0):
    print(f"{z:>5} {sigmoid(z):8.3f} {math.tanh(z):7.3f} {relu(z):5.1f} "
          f"{leaky_relu(z):7.3f} {gelu(z):7.3f}")

s = sigmoid(0.0)
print("max sigmoid'(z) =", s * (1 - s), "| tanh'(0) =", 1 - math.tanh(0.0) ** 2)`,
            out: `    z  sigmoid    tanh  relu   leaky    gelu
 -3.0    0.047  -0.995   0.0  -0.030  -0.004
 -1.0    0.269  -0.762   0.0  -0.010  -0.159
  0.0    0.500   0.000   0.0   0.000   0.000
  1.0    0.731   0.762   1.0   1.000   0.841
  3.0    0.953   0.995   3.0   3.000   2.996
max sigmoid'(z) = 0.25 | tanh'(0) = 1.0`
          },
          tips: [
            "Do not put softmax before `nn.CrossEntropyLoss`; it already applies log-softmax. Double softmax trains badly.",
            "A large learning rate can kill many ReLUs at once. If many activations are exactly 0 for every input, lower the LR or use Leaky ReLU/GELU."
          ],
          qa: [
            ["Why do neural networks need non-linear activation functions?", "Because a composition of linear functions is still linear. Without **non-linearity**, a 50-layer network equals a single matrix multiply and can only draw linear boundaries. The activation is what lets stacked layers represent curves, XOR and everything interesting."],
            ["Why is ReLU preferred over sigmoid in hidden layers?", "**ReLU** has gradient 1 for positive inputs, so it does not shrink gradients the way sigmoid does (max 0.25). It is cheap to compute and produces sparse activations. Sigmoid saturates, so gradients vanish in deep nets, and its outputs are not zero-centred, which slows learning."],
            ["What is the dying ReLU problem and how do you fix it?", "If a ReLU unit's pre-activation becomes negative for all inputs (often after a big update), its output and gradient are 0 forever, so it never recovers. Fixes: **Leaky ReLU/PReLU/GELU**, a lower learning rate, He initialisation, and normalisation layers."],
            ["Softmax vs sigmoid on the output layer?", "Use **softmax** when classes are mutually exclusive (exactly one label): it gives a distribution that sums to 1. Use **sigmoid** per output for binary or **multi-label** problems, where each class is an independent yes/no."]
          ]
        },
        {
          id: "loss-functions", t: "Loss functions: MSE, cross-entropy, BCE", level: "basic",
          tldr: "The loss turns predictions into one number to minimise. Match it to the task and the output activation.",
          points: [
            "**MSE** `mean((y − ŷ)²)` for regression. It punishes large errors heavily, so it is sensitive to outliers. **MAE/Huber** are more robust.",
            "**Cross-entropy** `−log p(true class)` for multi-class classification. It is the negative log-likelihood of the correct label under the softmax distribution.",
            "**Binary cross-entropy** `−[y log p + (1 − y) log(1 − p)]` for binary or multi-label tasks with sigmoid outputs.",
            "Cross-entropy with softmax has the clean gradient **`p − y`** with respect to the logits, which is why it trains much faster than MSE on probabilities.",
            "For numerical stability, frameworks fuse the activation into the loss: `nn.CrossEntropyLoss` (log-softmax + NLL) and `nn.BCEWithLogitsLoss` (sigmoid + BCE). Both expect **raw logits**.",
            "Extras worth naming: **label smoothing** (`CrossEntropyLoss(label_smoothing=0.1)`), class weights for imbalance, focal loss for heavy imbalance."
          ],
          table: {
            title: "Picking a loss in PyTorch",
            head: ["Task", "Output layer", "Loss", "Target format"],
            rows: [
              ["Regression", "Linear", "`nn.MSELoss` / `nn.HuberLoss`", "Float tensor, same shape"],
              ["Binary", "1 logit", "`nn.BCEWithLogitsLoss`", "Float 0/1"],
              ["Multi-label", "C logits", "`nn.BCEWithLogitsLoss`", "Float multi-hot (N, C)"],
              ["Multi-class", "C logits", "`nn.CrossEntropyLoss`", "Long class index (N,)"]
            ]
          },
          code: [
            {
              title: "Softmax, cross-entropy, BCE and MSE by hand",
              src: `import math

def softmax(logits):
    m = max(logits)                         # subtract max: avoids overflow
    exps = [math.exp(z - m) for z in logits]
    total = sum(exps)
    return [e / total for e in exps]

p = softmax([2.0, 1.0, 0.1])
print("softmax:", [round(v, 3) for v in p], "sum =", round(sum(p), 3))
print("CE, true class 0:", round(-math.log(p[0]), 3))   # confident & right
print("CE, true class 2:", round(-math.log(p[2]), 3))   # confident & wrong

def bce(y, prob):
    return -(y * math.log(prob) + (1 - y) * math.log(1 - prob))

print("BCE y=1 p=0.9:", round(bce(1, 0.9), 3), "| y=1 p=0.1:", round(bce(1, 0.1), 3))

y_true, y_pred = [3.0, -0.5, 2.0], [2.5, 0.0, 2.0]
mse = sum((a - b) ** 2 for a, b in zip(y_true, y_pred)) / len(y_true)
print("MSE:", round(mse, 4))
print("stable softmax of huge logits:", [round(v, 3) for v in softmax([1000.0, 1001.0])])`,
              out: `softmax: [0.659, 0.242, 0.099] sum = 1.0
CE, true class 0: 0.417
CE, true class 2: 2.317
BCE y=1 p=0.9: 0.105 | y=1 p=0.1: 2.303
MSE: 0.1667
stable softmax of huge logits: [0.269, 0.731]`
            },
            {
              title: "PyTorch: losses take raw logits",
              src: `import torch
import torch.nn as nn

logits = torch.tensor([[2.0, 1.0, 0.1],
                       [0.5, 2.5, 0.3]])          # (N=2, C=3), no softmax
targets = torch.tensor([0, 1])                     # class indices, dtype long
ce = nn.CrossEntropyLoss()(logits, targets)

bin_logits = torch.tensor([1.2, -0.8])
bin_targets = torch.tensor([1.0, 0.0])             # floats for BCE
bce = nn.BCEWithLogitsLoss()(bin_logits, bin_targets)

print(ce.item(), bce.item())`
            }
          ],
          tips: [
            "`CrossEntropyLoss` targets are class indices of dtype `long`, not one-hot (probability targets are allowed but are a different mode).",
            "Log of 0 is −∞. Never compute `log(sigmoid(x))` yourself; use the fused `WithLogits` losses."
          ],
          qa: [
            ["Why use cross-entropy instead of MSE for classification?", "With softmax/sigmoid outputs, MSE gives tiny gradients when the model is confidently wrong because the activation saturates. **Cross-entropy** cancels that saturation: its gradient w.r.t. the logits is simply `p − y`, so big mistakes give big gradients. It is also the maximum-likelihood loss for a categorical distribution."],
            ["Difference between `CrossEntropyLoss`, `NLLLoss` and `BCEWithLogitsLoss`?", "`CrossEntropyLoss` = `LogSoftmax` + `NLLLoss`, for single-label multi-class; it takes logits and class indices. `NLLLoss` expects **log-probabilities** you computed yourself. `BCEWithLogitsLoss` = sigmoid + BCE for binary or **multi-label** tasks, with float targets, computed in a numerically stable way."],
            ["What is label smoothing?", "Instead of a one-hot target, you give the true class `1 − ε` and spread `ε` across the others. It stops the model from pushing logits to infinity, improves **calibration** and often generalisation. PyTorch supports it via `label_smoothing` in `CrossEntropyLoss`."],
            ["Your classifier has a 99:1 class imbalance. What loss changes help?", "Use **class weights** (`weight=` in CE, `pos_weight=` in BCEWithLogits), **focal loss** to down-weight easy examples, or resample the data. Also evaluate with precision/recall, F1 or PR-AUC instead of accuracy."]
          ]
        }
      ]
    },
    {
      g: "Training mechanics",
      items: [
        {
          id: "backprop", t: "Backpropagation, chain rule & computational graphs", level: "mid",
          tldr: "Backprop applies the chain rule backwards through the computational graph to get every parameter's gradient in one pass.",
          points: [
            "The forward pass builds a **computational graph**: nodes are operations, edges carry tensors. Each op knows its local derivative.",
            "**Chain rule**: `∂L/∂w = ∂L/∂y · ∂y/∂w`. Backprop starts with `∂L/∂L = 1` and walks the graph in reverse, multiplying each upstream gradient by the local one.",
            "It is **reverse-mode automatic differentiation**: one backward pass gives the gradient for all parameters, at roughly 2x the cost of the forward pass. This is why it beats finite differences.",
            "Forward activations must be **stored** for the backward pass. That is why training needs much more memory than inference (and why gradient checkpointing trades compute for memory).",
            "When a value feeds several nodes, its gradients from each branch are **summed**.",
            "**Gradient checking**: compare analytic gradients with `(L(w+ε) − L(w−ε)) / 2ε` to catch bugs in hand-written backward code."
          ],
          code: {
            title: "Forward + backward pass of a tiny net, checked numerically",
            src: `import math

def sig(z): return 1 / (1 + math.exp(-z))

x, y = 1.5, 0.5                       # one training example
w1, b1, w2, b2 = 0.8, 0.1, -0.4, 0.2  # 1 hidden sigmoid unit, linear output

def forward(w1, b1, w2, b2):
    z1 = w1 * x + b1
    h = sig(z1)
    y_hat = w2 * h + b2
    loss = 0.5 * (y_hat - y) ** 2
    return z1, h, y_hat, loss

z1, h, y_hat, loss = forward(w1, b1, w2, b2)
print(f"forward : z1={z1:.4f} h={h:.4f} y_hat={y_hat:.4f} loss={loss:.4f}")

# backward: chain rule from the loss back to each weight
d_yhat = y_hat - y              # dL/dy_hat
d_w2, d_b2 = d_yhat * h, d_yhat
d_h = d_yhat * w2               # flows back through w2
d_z1 = d_h * h * (1 - h)        # sigmoid'(z) = s(1 - s)
d_w1, d_b1 = d_z1 * x, d_z1
print(f"backward: dw1={d_w1:.4f} db1={d_b1:.4f} dw2={d_w2:.4f} db2={d_b2:.4f}")

eps = 1e-6
numeric = (forward(w1 + eps, b1, w2, b2)[3] - forward(w1 - eps, b1, w2, b2)[3]) / (2 * eps)
print(f"gradient check dw1: numeric={numeric:.4f} close={abs(numeric - d_w1) < 1e-7}")

lr = 0.5
w1, b1, w2, b2 = w1 - lr * d_w1, b1 - lr * d_b1, w2 - lr * d_w2, b2 - lr * d_b2
print(f"loss after one SGD step: {forward(w1, b1, w2, b2)[3]:.4f}")`,
            out: `forward : z1=1.3000 h=0.7858 y_hat=-0.1143 loss=0.1887
backward: dw1=0.0620 db1=0.0414 dw2=-0.4828 db2=-0.6143
gradient check dw1: numeric=0.0620 close=True
loss after one SGD step: 0.0067`
          },
          tips: [
            "Gradients accumulate in PyTorch (`.grad +=`). Forgetting `optimizer.zero_grad()` silently mixes gradients from several batches.",
            "In-place ops on tensors that autograd saved for backward raise an error. Avoid `x += ...` on activations you need later."
          ],
          qa: [
            ["Explain backpropagation in simple terms.", "After the forward pass computes the loss, **backpropagation** walks the computational graph in reverse. At each node it multiplies the gradient coming from above by the node's local derivative (the **chain rule**) and passes it down. When it reaches a weight, that product is `∂L/∂w`. One backward pass gives gradients for every parameter, and the optimiser then uses them to update the weights."],
            ["Backprop vs gradient descent: what is the difference?", "**Backpropagation** is the algorithm that **computes** gradients. **Gradient descent** (or Adam etc.) is the optimisation rule that **uses** those gradients to update the weights. You can use backprop with any gradient-based optimiser."],
            ["Why does training use more memory than inference?", "The backward pass needs the **intermediate activations** from the forward pass to compute local derivatives, so they are kept in memory for every layer. Optimisers like Adam also store two extra tensors per parameter. Inference can discard activations right after use. **Gradient checkpointing** saves memory by recomputing some activations during backward."],
            ["What is a computational graph and is PyTorch's static or dynamic?", "It is a DAG of operations recording how outputs were computed from inputs, used to run backprop. PyTorch builds it **dynamically** (define-by-run) on every forward pass, so normal Python control flow works. `torch.compile` can capture and optimise it, but the eager model is still dynamic."]
          ],
          hood: {
            impl: "Each tensor produced by a differentiable op stores a `grad_fn` node. `loss.backward()` walks these nodes in reverse topological order, calling each node's backward function.",
            diagram: `Forward  ─────────────────────────────────────────────────►
  x ──┐
      ├─►[ × ]─ a ─►[ + ]─ z ─►[ σ ]─ h ─►[ × ]─ ŷ ─►[ loss ]─► L
 w1 ──┘               ▲                     ▲
                b1 ───┘               w2 ───┘
◄───────────────────────────────────────────────── Backward
 ∂L/∂w1 = ∂L/∂ŷ · ∂ŷ/∂h · ∂h/∂z · ∂z/∂a · ∂a/∂w1
        = (ŷ−y) ·  w2   · σ(1−σ) ·   1   ·   x`,
            points: [
              "Leaf tensors with `requires_grad=True` (the parameters) receive their result in `.grad`; intermediate tensors do not keep `.grad` unless you call `retain_grad()`.",
              "After `backward()` the graph is freed by default. Calling it twice needs `retain_graph=True`.",
              "Branches are summed: if `h` feeds two later ops, `∂L/∂h` is the sum of both branch gradients."
            ]
          }
        },
        {
          id: "batching", t: "Batch vs mini-batch vs SGD, epochs & iterations", level: "basic",
          tldr: "How many examples you use per update trades gradient accuracy against update speed. Mini-batches are the standard.",
          points: [
            "**Batch gradient descent** uses the whole dataset per update: exact gradient, but slow and memory-heavy.",
            "**Stochastic gradient descent** (strictly) uses one example per update: noisy but cheap, and the noise can help escape sharp minima.",
            "**Mini-batch** (e.g. 32–512) is the practical middle: vectorised on GPUs, reasonably smooth gradients. In practice “SGD” usually means mini-batch SGD.",
            "**Epoch** = one full pass over the training set. **Iteration/step** = one mini-batch forward + backward + optimiser update.",
            "Iterations per epoch = **ceil(N / batch_size)** (or floor with `drop_last=True`).",
            "Larger batches → fewer, more accurate steps; the **linear scaling rule** says scale LR roughly with batch size (with warmup). Very large batches can generalise slightly worse."
          ],
          table: {
            head: ["Variant", "Examples per step", "Gradient noise", "Speed per epoch", "Memory"],
            rows: [
              ["Batch GD", "All N", "None", "Slowest (1 step)", "Highest"],
              ["Mini-batch", "B (32–512)", "Moderate", "Fast on GPU", "Moderate"],
              ["Pure SGD", "1", "High", "Slow (no vectorisation)", "Lowest"]
            ]
          },
          code: {
            title: "Steps per epoch for each variant",
            src: `import math

n_examples, epochs = 50_000, 10
for name, batch in [("batch GD", n_examples), ("mini-batch", 64), ("pure SGD", 1)]:
    steps = math.ceil(n_examples / batch)
    print(f"{name:<10} batch={batch:<6} steps/epoch={steps:<6} total steps={steps * epochs}")`,
            out: `batch GD   batch=50000  steps/epoch=1      total steps=10
mini-batch batch=64     steps/epoch=782    total steps=7820
pure SGD   batch=1      steps/epoch=50000  total steps=500000`
          },
          tips: [
            "If the GPU cannot fit the batch you want, use **gradient accumulation**: run several small batches, call `backward()` on each (divide the loss by the number of steps), then call `step()` once.",
            "Shuffle the training data every epoch (`DataLoader(shuffle=True)`) but not the validation data."
          ],
          qa: [
            ["Difference between an epoch, a batch and an iteration?", "A **batch** is the subset of examples processed together. An **iteration** is one optimiser update on one batch. An **epoch** is one full pass over the training set. With 10,000 examples and batch size 100, one epoch is 100 iterations."],
            ["Why is mini-batch gradient descent the default?", "It balances the trade-offs: a batch is large enough to use **GPU parallelism** and give a stable gradient estimate, yet small enough for many updates per epoch and to fit in memory. The mild noise also acts as a regulariser."],
            ["How do you train with an effective batch of 1024 when only 128 fits in memory?", "Use **gradient accumulation**: for 8 micro-batches, compute `loss / 8` and call `backward()` each time (gradients add up), then call `optimizer.step()` and `zero_grad()`. BatchNorm still sees only 128 examples, so its statistics differ; LayerNorm-based models are unaffected."]
          ]
        },
        {
          id: "optimizers", t: "Optimisers: SGD, momentum, RMSProp, Adam, AdamW", level: "mid",
          tldr: "All optimisers follow the negative gradient; they differ in how they smooth it (momentum) and scale it per parameter (adaptive methods).",
          points: [
            "**SGD**: `w -= lr * g`. Simple; with a good schedule it often generalises best for CNNs.",
            "**Momentum**: keep a velocity `v = β v + g`, update `w -= lr * v`. It speeds up along consistent directions and damps zig-zags in narrow valleys. **Nesterov** looks ahead before computing the gradient.",
            "**RMSProp**: keeps a running average of squared gradients and divides by its square root, so each parameter gets its own effective step size.",
            "**Adam**: momentum (1st moment `m`) + RMSProp (2nd moment `v`) + **bias correction** because both start at 0. Defaults `lr=1e-3, betas=(0.9, 0.999), eps=1e-8`.",
            "**AdamW**: applies weight decay directly to the weights (`w -= lr * λ * w`) instead of adding `λw` to the gradient. With Adam, L2-in-the-gradient gets rescaled by the adaptive denominator, so it is **not** real weight decay. AdamW is the default for transformers (PyTorch default `weight_decay=0.01`).",
            "Adam uses about **3x the parameter memory** for optimiser state + params (params, `m`, `v`), which matters for large models."
          ],
          table: {
            head: ["Optimiser", "Keeps state", "Per-param step?", "Good for"],
            rows: [
              ["SGD", "None", "No", "Simple baselines"],
              ["SGD + momentum", "Velocity", "No", "CNNs (ResNet on ImageNet), best final accuracy with tuning"],
              ["RMSProp", "Avg of g²", "Yes", "RNNs, older RL work"],
              ["Adam", "m and v", "Yes", "Fast convergence, little tuning"],
              ["AdamW", "m and v", "Yes", "Transformers, fine-tuning, most modern work"]
            ]
          },
          code: [
            {
              title: "Steps to converge on a narrow valley (pure Python)",
              src: `import math

# f(x, y) = x^2 + 100*y^2 : curvature differs 100x between directions
def grad(p): return [2 * p[0], 200 * p[1]]
def loss(p): return p[0] ** 2 + 100 * p[1] ** 2

def train(update, max_steps=5000):
    p, state = [5.0, 1.0], {}
    for t in range(1, max_steps + 1):
        update(p, grad(p), state, t)
        if loss(p) < 1e-6:
            return t
    return "no convergence"

def sgd(p, g, s, t, lr=0.0099):        # lr must stay < 2/200 or y explodes
    for i in range(2):
        p[i] -= lr * g[i]

def momentum(p, g, s, t, lr=0.0099, beta=0.9):
    v = s.setdefault("v", [0.0, 0.0])
    for i in range(2):
        v[i] = beta * v[i] + g[i]
        p[i] -= lr * v[i]

def adam(p, g, s, t, lr=0.1, b1=0.9, b2=0.999, eps=1e-8):
    m = s.setdefault("m", [0.0, 0.0])
    v = s.setdefault("v", [0.0, 0.0])
    for i in range(2):
        m[i] = b1 * m[i] + (1 - b1) * g[i]
        v[i] = b2 * v[i] + (1 - b2) * g[i] ** 2
        m_hat, v_hat = m[i] / (1 - b1 ** t), v[i] / (1 - b2 ** t)
        p[i] -= lr * m_hat / (math.sqrt(v_hat) + eps)

for name, fn in [("SGD", sgd), ("Momentum", momentum), ("Adam", adam)]:
    print(f"{name:<9} steps to loss < 1e-6: {train(fn)}")`,
              out: `SGD       steps to loss < 1e-6: 463
Momentum  steps to loss < 1e-6: 131
Adam      steps to loss < 1e-6: 181`
            },
            {
              title: "PyTorch: AdamW without decay on biases and norm weights",
              src: `import torch

decay, no_decay = [], []
for name, p in model.named_parameters():
    if not p.requires_grad:
        continue
    (no_decay if p.ndim < 2 else decay).append(p)   # biases, LayerNorm/BN weights

optimizer = torch.optim.AdamW(
    [{"params": decay, "weight_decay": 0.05},
     {"params": no_decay, "weight_decay": 0.0}],
    lr=3e-4, betas=(0.9, 0.999),
)
sgd = torch.optim.SGD(model.parameters(), lr=0.1, momentum=0.9, nesterov=True, weight_decay=5e-4)`
            }
          ],
          tips: [
            "Adam with `weight_decay=` is L2 regularisation, not decoupled decay. If you want decoupled decay, use `AdamW`.",
            "Adam's `eps` matters in mixed precision; values like 1e-8 can underflow in fp16, which is one reason optimiser state is kept in fp32."
          ],
          qa: [
            ["Explain Adam. Why does it need bias correction?", "**Adam** keeps an exponential moving average of gradients `m` (momentum) and of squared gradients `v` (per-parameter scale) and updates `w -= lr * m̂ / (√v̂ + ε)`. Both averages start at 0, so early on they are biased towards 0, especially `v` with β2 = 0.999. **Bias correction** divides by `1 − βᵗ` so early steps are not too small or erratic."],
            ["What is the difference between Adam and AdamW?", "In Adam, weight decay is added to the gradient (`g + λw`), so it is then divided by `√v̂`. Parameters with large gradients get less regularisation, which is not what weight decay intends. **AdamW** decouples it: it shrinks the weights directly (`w -= lr·λ·w`) separately from the adaptive step. This generalises better and is the standard for transformers."],
            ["How does momentum help?", "**Momentum** averages recent gradients. In a narrow valley, the gradient components across the valley flip sign and cancel out, while the component along the valley keeps adding up. So it moves faster towards the minimum and oscillates less. It also helps roll through small bumps and plateaus."],
            ["When would you choose SGD with momentum over Adam?", "For well-studied vision models (ResNets on ImageNet) where a tuned **SGD + momentum** schedule often gives slightly better final accuracy and generalisation, and to save optimiser memory. Adam/AdamW is preferred for transformers, sparse gradients, quick prototyping and when you do not want to tune LR as carefully."]
          ],
          hood: {
            impl: "One Adam step per parameter tensor, element-wise. `t` is the step count, starting at 1.",
            diagram: `      g = ∇L(w)
          │
  ┌───────┴────────┐
  ▼                ▼
┌─────────────┐  ┌──────────────┐
│ m = β1·m    │  │ v = β2·v     │
│  + (1−β1)·g │  │  + (1−β2)·g² │
└──────┬──────┘  └──────┬───────┘
       ▼                ▼
  m̂ = m/(1−β1ᵗ)    v̂ = v/(1−β2ᵗ)
       └───────┬────────┘
               ▼
  w ← w − lr · m̂ / (√v̂ + ε)   [AdamW also: w ← w − lr·λ·w]`,
            points: [
              "`m̂/√v̂` is roughly scale-free: the step size is about `lr` whatever the raw gradient magnitude, which is why Adam needs little LR tuning.",
              "The state `m` and `v` has the same shape as the parameters, so a 7B-parameter model needs 2 × 7B extra fp32 numbers just for Adam state."
            ]
          }
        },
        {
          id: "lr-schedules", t: "Learning rate, schedules & warmup", level: "mid",
          tldr: "The learning rate is the most important hyperparameter. Start high enough to make progress, then decay; warm up first for large models.",
          points: [
            "Too high: the loss oscillates or becomes NaN. Too low: training is slow and can stall on plateaus.",
            "**Step decay**: multiply LR by e.g. 0.1 at fixed epochs (`StepLR`, `MultiStepLR`). **Exponential decay** shrinks it every epoch.",
            "**Cosine annealing** smoothly lowers LR from the max to a minimum along a half cosine. **One-cycle** ramps LR up then down within one run.",
            "**Warmup**: increase LR linearly from near 0 for the first few hundred or thousand steps. Early gradients are large and Adam's `v` estimate is unreliable, so warmup prevents early divergence. Standard for transformers.",
            "`ReduceLROnPlateau` lowers LR when a validation metric stops improving.",
            "**LR range test**: increase LR exponentially over a short run and pick a value a bit below where the loss starts rising."
          ],
          code: [
            {
              title: "Linear warmup + cosine decay (pure Python)",
              src: `import math

def lr_at(step, base_lr=1e-3, warmup=100, total=1000, min_lr=0.0):
    if step < warmup:
        return base_lr * (step + 1) / warmup
    progress = (step - warmup) / (total - warmup)          # 0 -> 1
    return min_lr + 0.5 * (base_lr - min_lr) * (1 + math.cos(math.pi * progress))

for step in (0, 49, 99, 100, 325, 550, 775, 999):
    print(f"step {step:>3}: lr = {lr_at(step):.2e}")`,
              out: `step   0: lr = 1.00e-05
step  49: lr = 5.00e-04
step  99: lr = 1.00e-03
step 100: lr = 1.00e-03
step 325: lr = 8.54e-04
step 550: lr = 5.00e-04
step 775: lr = 1.46e-04
step 999: lr = 3.05e-09`
            },
            {
              title: "PyTorch: warmup then cosine, stepped per iteration",
              src: `from torch.optim.lr_scheduler import LinearLR, CosineAnnealingLR, SequentialLR

optimizer = torch.optim.AdamW(model.parameters(), lr=1e-3)
warmup_steps, total_steps = 500, 10_000
scheduler = SequentialLR(
    optimizer,
    schedulers=[
        LinearLR(optimizer, start_factor=0.01, end_factor=1.0, total_iters=warmup_steps),
        CosineAnnealingLR(optimizer, T_max=total_steps - warmup_steps, eta_min=1e-5),
    ],
    milestones=[warmup_steps],
)

for step, (x, y) in enumerate(train_loader):
    loss = loss_fn(model(x), y)
    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
    scheduler.step()          # after optimizer.step(), once per iteration here`
            }
          ],
          tips: [
            "Call `scheduler.step()` **after** `optimizer.step()`. Be consistent about stepping per iteration or per epoch, and size `T_max` to match.",
            "When resuming from a checkpoint, save and restore the scheduler and optimiser state too, not just the model."
          ],
          qa: [
            ["Why do we use learning rate warmup?", "At the start the weights are random, gradients can be very large, and Adam's second-moment estimate is based on very few samples. A full LR can push the model into a bad region or cause NaNs. **Warmup** ramps the LR up over the first steps so training stabilises first. It matters most for transformers and large batch sizes."],
            ["Your loss goes down quickly then plateaus early. What do you try with the LR?", "First check whether the LR is too high (loss noisy around a level) or too low (smooth but slow). Add a **decay schedule** (cosine or step) so the model can settle into a minimum, or use `ReduceLROnPlateau`. Run an **LR range test** to find a good maximum."]
          ]
        },
        {
          id: "vanishing-init", t: "Vanishing/exploding gradients & weight init", level: "mid",
          tldr: "Gradients are products of many per-layer factors; if those factors are mostly below or above 1, gradients vanish or explode. Good init keeps signal variance steady.",
          points: [
            "Backprop multiplies one Jacobian per layer. If each factor is < 1 (e.g. sigmoid' ≤ 0.25) the gradient shrinks **exponentially** with depth; if > 1 it explodes.",
            "Symptoms: early layers barely change (vanishing), or loss/weights become NaN/inf (exploding).",
            "**Xavier/Glorot** init: `Var(w) = 2 / (fan_in + fan_out)`, designed for tanh/sigmoid so variance is kept in both forward and backward passes.",
            "**He/Kaiming** init: `Var(w) = 2 / fan_in`. The factor 2 compensates for ReLU zeroing half its inputs.",
            "Never initialise all weights to the same value (e.g. zeros): every unit in a layer gets the same gradient, so they stay identical (**symmetry problem**). Biases can be 0.",
            "Other fixes: ReLU-family activations, **BatchNorm/LayerNorm**, **residual connections**, LSTM/GRU gating, and **gradient clipping** for exploding gradients."
          ],
          table: {
            title: "Remedies at a glance",
            head: ["Problem", "Typical cause", "Fix"],
            rows: [
              ["Vanishing", "Saturating activations, deep plain nets, long RNN sequences", "ReLU/GELU, He init, residuals, normalisation, LSTM/GRU"],
              ["Exploding", "Large weights, RNNs, high LR", "Gradient clipping, lower LR, proper init, normalisation"],
              ["Symmetry", "Constant init", "Random init (Xavier/He)"]
            ]
          },
          code: [
            {
              title: "Activation scale after 20 ReLU layers for 3 init choices",
              src: `import math, random

random.seed(0)

def run(std, layers=20, width=128):
    x = [random.gauss(0, 1) for _ in range(width)]
    for _ in range(layers):
        W = [[random.gauss(0, std) for _ in range(width)] for _ in range(width)]
        x = [max(0.0, sum(w * v for w, v in zip(row, x))) for row in W]
    return math.sqrt(sum(v * v for v in x) / width)      # RMS of activations

n = 128
for name, std in [("std=0.01", 0.01), ("std=1.0", 1.0), ("He sqrt(2/n)", math.sqrt(2 / n))]:
    print(f"{name:<13} RMS after 20 ReLU layers: {run(std):.3e}")
print("sigmoid grad factor over 20 layers <=", f"{0.25 ** 20:.1e}")`,
              out: `std=0.01      RMS after 20 ReLU layers: 1.917e-22
std=1.0       RMS after 20 ReLU layers: 1.065e+18
He sqrt(2/n)  RMS after 20 ReLU layers: 6.462e-01
sigmoid grad factor over 20 layers <= 9.1e-13`
            },
            {
              title: "PyTorch: explicit init and gradient clipping",
              src: `import torch.nn as nn

def init_weights(m):
    if isinstance(m, (nn.Linear, nn.Conv2d)):
        nn.init.kaiming_normal_(m.weight, mode="fan_in", nonlinearity="relu")   # He
        if m.bias is not None:
            nn.init.zeros_(m.bias)

model.apply(init_weights)
# for a tanh network you would use nn.init.xavier_uniform_(m.weight)

loss.backward()
torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)   # before step()
optimizer.step()`
            }
          ],
          tips: [
            "PyTorch layers already have a sensible default init (Kaiming-uniform variant for `nn.Linear`/`nn.Conv2d`), so explicit init matters most for custom or very deep models.",
            "Clip by **global norm** (`clip_grad_norm_`) rather than per-value; it keeps the gradient direction."
          ],
          qa: [
            ["What is the vanishing gradient problem?", "During backprop the gradient for an early layer is a **product** of many per-layer derivatives. If those are below 1, as with sigmoid (max 0.25) or tanh in saturation, the product shrinks exponentially with depth. Early layers then learn extremely slowly or not at all. It was the main blocker for deep nets and plain RNNs on long sequences."],
            ["How do you deal with exploding gradients?", "**Gradient clipping** by global norm is the standard fix, especially for RNNs and transformers. Also lower the LR, use proper init, add normalisation, and check for bad data (inf/NaN inputs). In mixed precision, the GradScaler also skips steps with inf gradients."],
            ["Xavier vs He initialisation?", "Both pick the weight variance so activations keep roughly the same scale from layer to layer. **Xavier** uses `2/(fan_in + fan_out)` and assumes a symmetric, roughly linear activation such as tanh. **He** uses `2/fan_in` because ReLU discards half the signal, so it needs twice the variance. Use He with ReLU-family activations."],
            ["Why not initialise all weights to zero?", "All neurons in a layer would compute the same output and receive the same gradient, so they would stay **identical forever**: the layer behaves like one neuron. Random init breaks that symmetry. Biases can safely start at zero."]
          ]
        }
      ]
    },
    {
      g: "Regularisation & normalisation",
      items: [
        {
          id: "regularisation", t: "Regularisation: dropout, weight decay, early stopping, augmentation", level: "mid",
          tldr: "Regularisation reduces overfitting by limiting what the model can memorise or by showing it more varied data.",
          points: [
            "**Overfitting**: training loss keeps falling while validation loss rises. The model memorises noise.",
            "**Dropout** zeroes each activation with probability `p` during training and scales survivors by `1/(1−p)` (**inverted dropout**), so nothing changes at inference. It acts like training an ensemble of sub-networks.",
            "**Weight decay / L2** penalises large weights, giving smoother functions. **L1** pushes weights to exactly 0 (sparsity).",
            "**Early stopping**: monitor validation loss, keep the best checkpoint, stop after `patience` epochs without improvement.",
            "**Data augmentation**: random crops, flips, colour jitter, mixup/cutmix for images; noise, masking, back-translation for audio/text. Only apply it to the training set.",
            "Others: label smoothing, smaller model, more data, stochastic depth, batch norm's mild noise."
          ],
          code: [
            {
              title: "Early stopping with patience (pure Python)",
              src: `val_losses = [0.90, 0.71, 0.60, 0.55, 0.53, 0.54, 0.52, 0.53, 0.55, 0.56, 0.58]
patience, min_delta = 3, 1e-3
best, best_epoch, bad_epochs = float("inf"), 0, 0

for epoch, val in enumerate(val_losses, start=1):
    if val < best - min_delta:
        best, best_epoch, bad_epochs = val, epoch, 0      # save checkpoint here
    else:
        bad_epochs += 1
        if bad_epochs >= patience:
            print(f"stop at epoch {epoch}, restore epoch {best_epoch} (val={best})")
            break`,
              out: `stop at epoch 10, restore epoch 7 (val=0.52)`
            },
            {
              title: "Inverted dropout keeps the expected value",
              src: `import random

random.seed(42)
p = 0.5
acts = [1.0] * 10_000
dropped = [0.0 if random.random() < p else a / (1 - p) for a in acts]
print("zeroed fraction:", sum(1 for d in dropped if d == 0) / len(acts))
print("mean before:", sum(acts) / len(acts), "| mean after:", sum(dropped) / len(dropped))`,
              out: `zeroed fraction: 0.499
mean before: 1.0 | mean after: 1.002`
            },
            {
              title: "PyTorch: dropout layer and train-time augmentation",
              src: `import torch.nn as nn
from torchvision.transforms import v2

model = nn.Sequential(
    nn.Linear(784, 256), nn.ReLU(), nn.Dropout(p=0.3),
    nn.Linear(256, 10),
)

train_tf = v2.Compose([
    v2.RandomResizedCrop(224), v2.RandomHorizontalFlip(),
    v2.ToImage(), v2.ToDtype(torch.float32, scale=True),
    v2.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])
val_tf = v2.Compose([
    v2.Resize(256), v2.CenterCrop(224),
    v2.ToImage(), v2.ToDtype(torch.float32, scale=True),
    v2.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225]),
])`
            }
          ],
          tips: [
            "Do not augment validation/test data (except deliberate test-time augmentation). Keep normalisation identical in both.",
            "Do not apply dropout right before the output layer of a regression model or inside BatchNorm blocks without thought; dropout + BN can conflict because BN's statistics shift between train and eval."
          ],
          qa: [
            ["How does dropout work, and what happens at inference?", "During training each unit is dropped with probability `p`, so the network cannot rely on any single unit and learns redundant features; it is like averaging many thinned networks. With **inverted dropout**, kept activations are scaled by `1/(1−p)` during training, so at inference (`model.eval()`) dropout is simply turned off and no rescaling is needed."],
            ["What is the difference between L1 and L2 regularisation?", "**L2** adds `λ Σ w²`: it shrinks all weights smoothly towards zero but rarely to exactly zero. **L1** adds `λ Σ |w|`: its constant-size gradient drives many weights to **exactly zero**, giving sparse models. L2 (as weight decay) is the norm in deep learning."],
            ["Your model has 99% training accuracy and 70% validation accuracy. What do you do?", "That is **overfitting**. In order: get more data or stronger **augmentation**, add **dropout** / weight decay, use early stopping, reduce model size, or use transfer learning from a pretrained model. Also double-check for a train/val distribution mismatch or leakage."]
          ]
        },
        {
          id: "normalisation", t: "Batch norm vs layer norm", level: "adv",
          tldr: "Both normalise activations to zero mean and unit variance, then rescale with learnable γ and β. They differ in which axis they average over.",
          points: [
            "**BatchNorm** computes mean/variance per feature (channel) **across the batch** (and spatial positions for CNNs). It keeps **running averages** to use at inference.",
            "**LayerNorm** computes mean/variance per sample **across its features**. It behaves the same in training and inference and does not depend on batch size.",
            "Benefits: allows higher learning rates, makes training less sensitive to init, smooths the loss landscape, and BN adds mild regularising noise.",
            "BN struggles with **small batches**, variable-length sequences and when train/inference batches differ. That is why transformers and RNNs use LayerNorm (or **RMSNorm**, which skips the mean subtraction).",
            "Variants: **GroupNorm** (groups of channels, good for small-batch detection/segmentation), **InstanceNorm** (style transfer).",
            "Transformers today mostly use **pre-norm** (normalise before attention/MLP inside the residual branch), which trains more stably than post-norm."
          ],
          table: {
            head: ["", "BatchNorm", "LayerNorm"],
            rows: [
              ["Statistics over", "Batch (and H, W) per channel", "Features of one sample"],
              ["Train vs eval", "Different: batch stats vs running stats", "Same computation"],
              ["Batch-size dependent", "Yes, poor below ~8–16", "No"],
              ["Typical use", "CNNs", "Transformers, RNNs"],
              ["Learnable params", "γ, β per channel", "γ, β per feature"]
            ]
          },
          code: {
            title: "Which axis gets normalised (pure Python)",
            src: `import math

batch = [[1.0, 5.0, 3.0, 0.0],      # sample 1 (4 features)
         [2.0, 1.0, 6.0, 8.0],      # sample 2
         [6.0, 3.0, 9.0, 4.0]]      # sample 3

def norm(v, eps=1e-5):
    m = sum(v) / len(v)
    var = sum((x - m) ** 2 for x in v) / len(v)
    return [round((x - m) / math.sqrt(var + eps), 2) for x in v]

cols = [norm(list(c)) for c in zip(*batch)]          # BatchNorm: per feature
bn = [list(r) for r in zip(*cols)]
ln = [norm(row) for row in batch]                    # LayerNorm: per sample
print("BatchNorm:", bn)
print("LayerNorm:", ln)`,
            out: `BatchNorm: [[-0.93, 1.22, -1.22, -1.22], [-0.46, -1.22, 0.0, 1.22], [1.39, 0.0, 1.22, 0.0]]
LayerNorm: [[-0.65, 1.43, 0.39, -1.17], [-0.79, -1.14, 0.61, 1.31], [0.22, -1.09, 1.53, -0.65]]`
          },
          tips: [
            "Forgetting `model.eval()` leaves BN using the current batch statistics at inference, so predictions change with batch composition and are wrong for batch size 1.",
            "A conv layer followed by BN does not need a bias (`bias=False`): BN's β does the same job."
          ],
          qa: [
            ["What is the difference between BatchNorm and LayerNorm?", "**BatchNorm** normalises each feature using statistics computed across the mini-batch and keeps running averages for inference. **LayerNorm** normalises each sample across its own features, so it does not depend on other samples or batch size and behaves identically in train and eval. CNNs usually use BN; transformers and RNNs use LN."],
            ["How does BatchNorm behave differently in training and inference?", "In training it uses the **current batch's** mean and variance and updates **running estimates** with momentum. In `eval()` mode it uses those running estimates, so the output for one example does not depend on the rest of the batch. Forgetting `model.eval()` is a classic bug."],
            ["Why do transformers use LayerNorm instead of BatchNorm?", "Sequences have variable length and padding, batches are often small per device, and at inference you generate one token at a time. Batch statistics are noisy or meaningless there. **LayerNorm** works per token, independent of the batch. Many recent LLMs use **RMSNorm**, which is cheaper and works as well."],
            ["Why does BatchNorm help training?", "The original paper said it reduces internal covariate shift. Later work suggests the main effect is a **smoother loss landscape**, which allows larger learning rates and makes training less sensitive to initialisation. The batch noise also gives a small regularisation effect."]
          ],
          hood: {
            impl: "For a CNN activation tensor of shape (N, C, H, W), the norms differ only in which axes the mean and variance are taken over.",
            diagram: `            BatchNorm                    LayerNorm
     ┌───┬───┬───┬───┐            ┌───┬───┬───┬───┐
 n=1 │ ▓ │   │   │   │        n=1 │ ▓ │ ▓ │ ▓ │ ▓ │
     ├───┼───┼───┼───┤            ├───┼───┼───┼───┤
 n=2 │ ▓ │   │   │   │        n=2 │   │   │   │   │
     ├───┼───┼───┼───┤            ├───┼───┼───┼───┤
 n=3 │ ▓ │   │   │   │        n=3 │   │   │   │   │
     └───┴───┴───┴───┘            └───┴───┴───┴───┘
      c=1 c=2 c=3 c=4              c=1 c=2 c=3 c=4
 one stat per channel,          one stat per sample,
 over N (and H×W)               over C (and H×W)
 y = γ · (x − μ) / √(σ² + ε) + β`,
            points: [
              "BN's running stats: `running_mean = (1 − momentum)·running_mean + momentum·batch_mean`, with PyTorch's default momentum 0.1.",
              "At inference BN is just an affine transform, so it can be **folded** into the preceding conv's weights for faster deployment."
            ]
          }
        }
      ]
    },
    {
      g: "Architectures",
      items: [
        {
          id: "cnn", t: "CNNs: convolution, stride, padding, pooling, receptive field", level: "mid",
          tldr: "Convolutions slide small shared filters over the input, giving local, translation-equivariant features with far fewer parameters than dense layers.",
          points: [
            "A **kernel/filter** (e.g. 3x3xC_in) is slid over the input; at each position it computes a dot product, producing one **feature map**. A layer has C_out filters.",
            "**Parameter sharing** and **local connectivity**: a 3x3 conv from 64 to 128 channels has `3·3·64·128 + 128 = 73,856` params regardless of image size.",
            "**Stride** S skips positions (downsampling). **Padding** P adds zeros around the border; `P = (K−1)/2` with stride 1 keeps the size (“same”).",
            "Output size: **`⌊(N + 2P − D(K−1) − 1) / S⌋ + 1`**, which is `⌊(N + 2P − K)/S⌋ + 1` with dilation D = 1.",
            "**Pooling** (max/average) downsamples and adds small translation invariance; it has no parameters. **Global average pooling** replaces big dense layers at the end of modern CNNs.",
            "**Receptive field**: how much of the input one output unit sees. It grows with depth, kernel size, stride and dilation. 1x1 convs mix channels cheaply (bottlenecks)."
          ],
          code: [
            {
              title: "Output size and receptive field calculators",
              src: `def conv_out(n, k, s=1, p=0, d=1):
    return (n + 2 * p - d * (k - 1) - 1) // s + 1

print("ResNet stem 224, 7x7 s2 p3   ->", conv_out(224, 7, s=2, p=3))
print("then maxpool 3x3 s2 p1       ->", conv_out(112, 3, s=2, p=1))
print("3x3 s1 p1 ('same') on 32     ->", conv_out(32, 3, p=1))
print("LeNet 5x5 no pad on 32       ->", conv_out(32, 5))
print("2x2 pool s2 on 28            ->", conv_out(28, 2, s=2))

def receptive_field(layers):          # layers: list of (kernel, stride)
    rf, jump = 1, 1
    for k, s in layers:
        rf += (k - 1) * jump
        jump *= s
    return rf

print("RF of two 3x3 convs   :", receptive_field([(3, 1), (3, 1)]))
print("RF of three 3x3 convs :", receptive_field([(3, 1)] * 3))
print("params 3x 3x3 vs 1x 7x7 (C=64):", 3 * 3 * 3 * 64 * 64, "vs", 7 * 7 * 64 * 64)`,
              out: `ResNet stem 224, 7x7 s2 p3   -> 112
then maxpool 3x3 s2 p1       -> 56
3x3 s1 p1 ('same') on 32     -> 32
LeNet 5x5 no pad on 32       -> 28
2x2 pool s2 on 28            -> 14
RF of two 3x3 convs   : 5
RF of three 3x3 convs : 7
params 3x 3x3 vs 1x 7x7 (C=64): 110592 vs 200704`
            },
            {
              title: "PyTorch: a small CNN for 32x32 RGB images",
              src: `import torch
import torch.nn as nn

class SmallCNN(nn.Module):
    def __init__(self, num_classes=10):
        super().__init__()
        self.features = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, padding=1, bias=False),   # 32x32
            nn.BatchNorm2d(32), nn.ReLU(),
            nn.MaxPool2d(2),                                          # 16x16
            nn.Conv2d(32, 64, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(64), nn.ReLU(),
            nn.MaxPool2d(2),                                          # 8x8
        )
        self.head = nn.Sequential(
            nn.AdaptiveAvgPool2d(1), nn.Flatten(), nn.Linear(64, num_classes)
        )

    def forward(self, x):                 # x: (N, 3, 32, 32)
        return self.head(self.features(x))

logits = SmallCNN()(torch.randn(8, 3, 32, 32))
print(logits.shape)   # torch.Size([8, 10])`
            }
          ],
          tips: [
            "PyTorch image tensors are **(N, C, H, W)**. Passing (N, H, W, C) from PIL/numpy without permuting is a common shape bug.",
            "Technically CNN layers compute **cross-correlation** (the kernel is not flipped); the name convolution stuck."
          ],
          qa: [
            ["Why use convolutions instead of fully connected layers for images?", "A dense layer on a 224×224×3 image would need ~150k weights per neuron and ignores spatial structure. A conv uses **local connectivity** and **weight sharing**: the same small filter is applied everywhere, so there are far fewer parameters, it is **translation-equivariant**, and it learns local patterns such as edges that matter anywhere in the image."],
            ["Compute the output size: 64×64 input, 5×5 kernel, stride 2, padding 2.", "`⌊(64 + 2·2 − 5) / 2⌋ + 1 = ⌊63/2⌋ + 1 = 31 + 1 = ` **32**. So the output is 32×32 with as many channels as there are filters."],
            ["Why do VGG and ResNet stack 3×3 convs instead of using large kernels?", "Two 3×3 convs have the same **5×5 receptive field** as one 5×5, and three match a 7×7, but with fewer parameters (27C² vs 49C² for 7×7) and **more non-linearities** in between. That makes the network more expressive and cheaper."],
            ["What is a 1×1 convolution for?", "It mixes information **across channels** at each pixel without looking at neighbours. It is used to cheaply reduce or expand channel count (bottleneck blocks in ResNet, Inception), and to add non-linearity at low cost."]
          ]
        },
        {
          id: "cnn-architectures", t: "Classic CNNs: LeNet → ResNet & skip connections", level: "adv",
          tldr: "Each classic architecture added one key idea; ResNet's residual connections made very deep networks trainable.",
          points: [
            "**LeNet-5** (1998): conv → pool → conv → pool → dense for digit recognition. Established the conv-pool pattern.",
            "**AlexNet** (2012): won ImageNet by a wide margin using ReLU, dropout, data augmentation and GPUs. Started the deep learning boom.",
            "**VGG** (2014): only 3×3 convs, very uniform, 16–19 layers; simple but heavy (~138M params for VGG-16).",
            "**GoogLeNet/Inception** (2014): parallel 1×1/3×3/5×5 branches with 1×1 bottlenecks; very parameter-efficient.",
            "**ResNet** (2015): a **residual block** outputs `F(x) + x`. A deeper plain net trained *worse* (the degradation problem); with identity skips, layers only learn a residual and can easily act as identity. Enabled 152+ layers.",
            "Later: **DenseNet** (concatenate all previous features), **MobileNet** (depthwise separable convs), **EfficientNet** (compound scaling), **ConvNeXt** (modernised ResNet), and **Vision Transformers**."
          ],
          table: {
            head: ["Model", "Year", "Key idea", "Depth"],
            rows: [
              ["LeNet-5", "1998", "Conv + pool + dense pattern", "~7 layers"],
              ["AlexNet", "2012", "ReLU, dropout, GPU training", "8"],
              ["VGG-16/19", "2014", "Stacks of 3×3 convs", "16–19"],
              ["GoogLeNet", "2014", "Inception modules, 1×1 bottlenecks", "22"],
              ["ResNet", "2015", "Residual/skip connections, BN", "18–152+"],
              ["MobileNet", "2017", "Depthwise separable convs for mobile", "~28"]
            ]
          },
          code: {
            title: "PyTorch: basic residual block",
            src: `import torch.nn as nn
import torch.nn.functional as F

class BasicBlock(nn.Module):
    def __init__(self, in_ch, out_ch, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(in_ch, out_ch, 3, stride=stride, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(out_ch)
        self.conv2 = nn.Conv2d(out_ch, out_ch, 3, padding=1, bias=False)
        self.bn2 = nn.BatchNorm2d(out_ch)
        self.shortcut = nn.Identity()
        if stride != 1 or in_ch != out_ch:            # match shape for the add
            self.shortcut = nn.Sequential(
                nn.Conv2d(in_ch, out_ch, 1, stride=stride, bias=False),
                nn.BatchNorm2d(out_ch),
            )

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        return F.relu(out + self.shortcut(x))         # F(x) + x`
          },
          tips: [
            "The skip path must match the main path's shape. When stride or channels change, use a 1×1 conv (projection) on the shortcut.",
            "The degradation problem is **not** overfitting: the deeper plain net has higher **training** error too."
          ],
          qa: [
            ["What problem do residual connections solve?", "Very deep plain networks trained **worse** than shallower ones, even on training data (the **degradation problem**), because optimisation got harder and gradients faded. A residual block computes `x + F(x)`, so the layers only need to learn a correction, and an identity mapping is trivially available. The skip also gives gradients a direct path back: `∂(x + F(x))/∂x = 1 + ∂F/∂x`."],
            ["Walk through the evolution from LeNet to ResNet.", "**LeNet** showed conv + pool works on digits. **AlexNet** scaled it with ReLU, dropout and GPUs to win ImageNet 2012. **VGG** showed deep stacks of small 3×3 kernels work well. **Inception** made networks wider and cheaper with parallel branches and 1×1 bottlenecks. **ResNet** added skip connections and BN, making 100+ layer nets trainable and becoming the default backbone."],
            ["What is a depthwise separable convolution?", "It splits a standard conv into a **depthwise** conv (one K×K filter per input channel) and a **pointwise** 1×1 conv that mixes channels. It cuts compute and parameters by roughly a factor of K² (about 8–9x for 3×3), which is why MobileNet and EfficientNet use it."]
          ],
          hood: {
            impl: "A residual block adds its input to the output of two conv layers before the final ReLU.",
            diagram: `          x
          │
   ┌──────┴───────────────┐
   │                      │ identity (or 1×1 conv
   ▼                      │  if shape changes)
┌─────────────────┐       │
│ 3×3 conv, BN    │       │
│ ReLU            │       │
├─────────────────┤       │
│ 3×3 conv, BN    │       │
└────────┬────────┘       │
         ▼                │
        (+) ◄─────────────┘
         │   F(x) + x
         ▼
       ReLU`,
            points: [
              "Backward through the add, the gradient is copied unchanged to the shortcut, so even if `∂F/∂x` is tiny the signal still reaches early layers.",
              "ResNet-50 and deeper use a **bottleneck** block: 1×1 (reduce) → 3×3 → 1×1 (expand), keeping compute low at high channel counts."
            ]
          }
        },
        {
          id: "rnn-lstm", t: "RNNs, LSTM & GRU", level: "mid",
          tldr: "RNNs process sequences step by step with a hidden state. LSTMs and GRUs add gates so information and gradients can survive over long ranges.",
          points: [
            "A vanilla **RNN** updates `h_t = tanh(W_x x_t + W_h h_{t−1} + b)` with the **same weights** at every time step. Training uses **backprop through time (BPTT)** over the unrolled sequence.",
            "Repeated multiplication by `W_h` makes gradients **vanish or explode** over long sequences, so plain RNNs forget after ~10–20 steps. Truncated BPTT and clipping help a bit.",
            "**LSTM** adds a **cell state** `c_t` updated additively, controlled by sigmoid gates: **forget** (what to erase), **input** (what to write), **output** (what to expose as `h_t`).",
            "Because `c_t = f ⊙ c_{t−1} + i ⊙ g`, the gradient through the cell is multiplied by the forget gate, not by a weight matrix, so it can flow for many steps when `f ≈ 1`.",
            "**GRU** merges forget and input into an **update gate** and adds a **reset gate**; no separate cell state. Fewer parameters, often similar accuracy.",
            "Today transformers dominate most sequence tasks, but RNNs remain relevant for streaming/low-latency use and as the basis of modern state-space and linear-recurrent models."
          ],
          table: {
            head: ["", "Vanilla RNN", "LSTM", "GRU"],
            rows: [
              ["Gates", "None", "Forget, input, output", "Update, reset"],
              ["State", "h", "h and cell c", "h"],
              ["Params per layer (PyTorch)", "1x", "4x", "3x"],
              ["Long-range memory", "Poor", "Good", "Good"],
              ["Speed", "Fastest", "Slowest", "Between"]
            ]
          },
          code: {
            title: "PyTorch: LSTM shapes",
            src: `import torch
import torch.nn as nn

lstm = nn.LSTM(input_size=10, hidden_size=20, num_layers=2,
               batch_first=True, dropout=0.2, bidirectional=False)
x = torch.randn(4, 7, 10)                 # (batch, seq_len, features)
output, (h_n, c_n) = lstm(x)
print(output.shape)   # torch.Size([4, 7, 20])  top layer, every time step
print(h_n.shape)      # torch.Size([2, 4, 20])  last step, every layer
print(c_n.shape)      # torch.Size([2, 4, 20])

# layer-1 params: 4 gates * (W_ih 20x10 + W_hh 20x20 + b_ih 20 + b_hh 20) = 2560
gru = nn.GRU(input_size=10, hidden_size=20, batch_first=True)`
          },
          tips: [
            "PyTorch RNN layers default to `batch_first=False`, i.e. (seq_len, batch, features). Mixing these up silently trains on the wrong axis.",
            "For padded batches of variable length, use `pack_padded_sequence` so padding does not affect the final hidden state."
          ],
          qa: [
            ["Explain the gates of an LSTM.", "The **forget gate** `f = σ(...)` decides how much of the old cell state to keep. The **input gate** `i` decides how much of the new candidate `g = tanh(...)` to write. The cell updates as `c = f⊙c_prev + i⊙g`. The **output gate** `o` decides how much of `tanh(c)` to expose as the hidden state `h`. All gates look at `x_t` and `h_{t−1}`."],
            ["How does an LSTM help with vanishing gradients?", "The cell state is updated **additively** and its gradient path is scaled by the forget gate rather than repeatedly multiplied by a weight matrix and squashed by tanh. When the forget gate is near 1, gradients can travel across many time steps almost unchanged, much like a residual connection through time."],
            ["LSTM vs GRU?", "A **GRU** has two gates (update and reset) and no separate cell state, so it has about 25% fewer parameters and is faster. An **LSTM** has three gates and a cell state, which can help on tasks needing very long or precise memory. In practice results are often similar; try both."],
            ["Why did transformers replace RNNs for most NLP tasks?", "RNNs process tokens **sequentially**, so they cannot parallelise across time during training, and long-range dependencies must survive many steps. **Self-attention** connects any two positions in one step and processes the whole sequence in parallel on GPUs, which scales much better."]
          ],
          hood: {
            impl: "One LSTM step: four linear maps of `[h_{t−1}, x_t]` produce the gates; the cell state runs along the top as a mostly additive path.",
            diagram: `c_{t-1} ───►( × )────────►( + )──────────────┬──────► c_t
              ▲             ▲                │
              f           ( × )            tanh
              │            ▲ ▲               │
              │            i g             ( × )◄─ o
              │            │ │               │
       ┌──────┴────────────┴─┴───────┐       └──────► h_t
       │ f, i, o = σ(W·[h, x] + b)   │
       │ g = tanh(W·[h, x] + b)      │
       └──────────────▲──────────────┘
                      │
               [h_{t-1}, x_t]`,
            points: [
              "A common trick is to initialise the forget-gate bias to 1 so the LSTM remembers by default early in training.",
              "PyTorch stores the four gate weights stacked in one matrix (`weight_ih_l0` has shape `(4*hidden, input)`) for one fast matmul."
            ]
          }
        },
        {
          id: "seq2seq-attention", t: "Seq2seq & attention (intro)", level: "adv",
          tldr: "Seq2seq maps one sequence to another with an encoder and a decoder. Attention lets the decoder look at all encoder states, removing the fixed-vector bottleneck.",
          points: [
            "**Encoder–decoder (seq2seq)**: the encoder reads the input (e.g. a French sentence) into hidden states; the decoder generates the output token by token.",
            "Early seq2seq squeezed the whole input into **one context vector**, a bottleneck that hurt long sentences.",
            "**Attention** (Bahdanau 2014): at each decoder step compute a score between the decoder state and every encoder state, softmax them into weights, and use the weighted sum as the context.",
            "**Scaled dot-product attention**: `softmax(QKᵀ / √d_k) V`. Dividing by √d_k keeps the dot products from growing with dimension and saturating the softmax.",
            "**Teacher forcing**: during training the decoder gets the true previous token, not its own prediction. Fast and stable, but causes **exposure bias** at inference.",
            "Decoding: greedy, **beam search** (keep top-k partial sequences), or sampling (temperature, top-k, top-p). The **Transformer** (2017) uses attention only, with no recurrence."
          ],
          code: {
            title: "Scaled dot-product attention for one query (pure Python)",
            src: `import math

def softmax(xs):
    m = max(xs)
    e = [math.exp(x - m) for x in xs]
    return [v / sum(e) for v in e]

query = [1.0, 0.0]                                   # what the decoder is looking for
keys = [[1.0, 0.0], [0.0, 1.0], [0.7, 0.7]]          # one key per encoder position
values = [[10.0, 0.0], [0.0, 10.0], [5.0, 5.0]]

d_k = len(query)
scores = [sum(q * k for q, k in zip(query, key)) / math.sqrt(d_k) for key in keys]
weights = softmax(scores)
context = [sum(w * v[i] for w, v in zip(weights, values)) for i in range(2)]

print("scores :", [round(s, 3) for s in scores])
print("weights:", [round(w, 3) for w in weights])
print("context:", [round(c, 3) for c in context])`,
            out: `scores : [0.707, 0.0, 0.495]
weights: [0.434, 0.214, 0.351]
context: [6.101, 3.899]`
          },
          tips: [
            "Attention weights are not a guaranteed explanation of model reasoning; treat them as a rough signal.",
            "Self-attention is O(n²) in sequence length in time and memory, which is the main cost for long contexts."
          ],
          qa: [
            ["What problem did attention solve in seq2seq models?", "The basic encoder–decoder compressed the whole source sentence into **one fixed-size vector**, so quality dropped on long inputs. **Attention** lets the decoder build a fresh context at every output step as a weighted average of all encoder states, focusing on the relevant words. It also gives gradients a short path to every input position."],
            ["Why divide by √d_k in scaled dot-product attention?", "If query and key components have unit variance, their dot product has variance `d_k`. For large `d_k` the scores get large, the softmax becomes nearly one-hot and its gradients vanish. Dividing by **√d_k** brings the variance back to about 1."],
            ["What is teacher forcing and what problem does it cause?", "In training, the decoder receives the **ground-truth** previous token rather than its own prediction. This makes training fast, parallel (for transformers) and stable. But at inference it must consume its own possibly wrong outputs, a mismatch called **exposure bias**; scheduled sampling is one mitigation."]
          ]
        },
        {
          id: "generative", t: "Generative models: GANs, VAEs, diffusion", level: "adv",
          tldr: "GANs learn via a generator-vs-discriminator game, VAEs learn a probabilistic latent space, and diffusion models learn to reverse a gradual noising process.",
          points: [
            "**GAN**: a generator G maps noise to samples; a discriminator D tries to tell real from fake. They train in a minimax game. Sharp samples but unstable training and **mode collapse** (G produces little variety).",
            "GAN stabilisers: Wasserstein loss with gradient penalty, spectral norm, careful LR balance, StyleGAN-style architectures.",
            "**Autoencoder**: encoder compresses to a latent code, decoder reconstructs. A **VAE** makes the latent a distribution: loss = reconstruction + **KL divergence** to a standard normal prior.",
            "The **reparameterisation trick** `z = μ + σ ⊙ ε, ε ~ N(0, I)` makes sampling differentiable so the encoder can be trained by backprop. VAEs train stably but samples are often blurry.",
            "**Diffusion models** add Gaussian noise over many steps (forward process) and train a network (often a U-Net or transformer) to **predict the noise** at each step. Generation starts from pure noise and denoises step by step.",
            "Diffusion gives high quality and diversity with stable training, at the cost of slow multi-step sampling (reduced by DDIM-style samplers, distillation). **Latent diffusion** (Stable Diffusion) runs the process in a VAE's latent space to save compute."
          ],
          table: {
            head: ["", "GAN", "VAE", "Diffusion"],
            rows: [
              ["Training signal", "Adversarial game", "Reconstruction + KL (ELBO)", "Predict added noise (denoising)"],
              ["Training stability", "Hard", "Stable", "Stable"],
              ["Sample quality", "Sharp", "Often blurry", "Very high"],
              ["Diversity", "Risk of mode collapse", "Good", "Good"],
              ["Sampling speed", "One forward pass", "One forward pass", "Many steps (can be reduced)"],
              ["Latent space", "Implicit", "Explicit, smooth", "Noise at each step"]
            ]
          },
          tips: [
            "If asked “which would you pick today for image generation?”, diffusion (often latent diffusion) is the usual answer; GANs still win where one-step speed matters.",
            "Know the difference between an autoencoder (deterministic code) and a VAE (distribution over codes that you can sample from)."
          ],
          qa: [
            ["How does a GAN work and why is it hard to train?", "A **generator** creates fake samples from noise and a **discriminator** classifies real vs fake; each is trained to beat the other. Training is a moving-target game rather than minimising one fixed loss, so it can oscillate, the discriminator can overpower the generator (vanishing gradients), or the generator can collapse to a few outputs (**mode collapse**)."],
            ["What is the reparameterisation trick in a VAE?", "Sampling `z ~ N(μ, σ²)` is not differentiable with respect to μ and σ. Rewriting it as `z = μ + σ·ε` with `ε ~ N(0, 1)` moves the randomness into `ε`, so gradients flow through μ and σ to the encoder. That is the **reparameterisation trick**."],
            ["Explain diffusion models in two minutes.", "A **forward process** gradually adds Gaussian noise to an image over T steps until it is pure noise. A network is trained to look at a noisy image and the step number and **predict the noise** that was added, which is a simple regression loss. To generate, start from random noise and repeatedly remove the predicted noise. Conditioning (for example on text embeddings) steers what gets generated."]
          ]
        }
      ]
    },
    {
      g: "Deep learning in practice (PyTorch)",
      items: [
        {
          id: "pytorch-loop", t: "PyTorch training loop & autograd", level: "basic",
          tldr: "Every PyTorch training step is: zero the grads, forward, compute loss, backward, optimiser step. Evaluation uses `model.eval()` and `torch.no_grad()`.",
          points: [
            "Tensors with `requires_grad=True` are tracked by **autograd**. `loss.backward()` fills `.grad` on each leaf parameter.",
            "Gradients **accumulate** across `backward()` calls, so call `optimizer.zero_grad()` every step (default `set_to_none=True` frees the memory).",
            "`model.train()` / `model.eval()` switch layer **behaviour**: dropout on/off, BatchNorm batch stats vs running stats. They do **not** turn off gradient tracking.",
            "`torch.no_grad()` (or the stricter, faster `torch.inference_mode()`) disables graph building, saving memory and time. It does **not** change dropout/BN behaviour. Use both for evaluation.",
            "Move the model and each batch to the same **device** (`.to(device)`). Use `DataLoader` for batching, shuffling and parallel loading (`num_workers`, `pin_memory`).",
            "Save `model.state_dict()` (and optimiser/scheduler state for resuming), not the whole pickled model. `torch.compile(model)` can speed up training in PyTorch 2.x."
          ],
          table: {
            title: "`model.eval()` vs `torch.no_grad()`",
            head: ["", "`model.eval()`", "`torch.no_grad()`"],
            rows: [
              ["What it changes", "Dropout off, BN uses running stats", "No autograd graph is recorded"],
              ["Affects gradients?", "No", "Yes, none are computed"],
              ["Saves memory?", "No", "Yes"],
              ["Needed for correct eval?", "Yes", "No, but strongly recommended"]
            ]
          },
          code: [
            {
              title: "A complete, idiomatic training + validation loop",
              src: `import torch
import torch.nn as nn
from torch.utils.data import DataLoader

device = "cuda" if torch.cuda.is_available() else "cpu"
model = MyModel().to(device)
loss_fn = nn.CrossEntropyLoss()
optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)
train_loader = DataLoader(train_ds, batch_size=64, shuffle=True, num_workers=4, pin_memory=True)
val_loader = DataLoader(val_ds, batch_size=256)

for epoch in range(num_epochs):
    model.train()                                   # dropout/BN in training mode
    for x, y in train_loader:
        x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
        optimizer.zero_grad()                       # 1. clear old gradients
        logits = model(x)                           # 2. forward
        loss = loss_fn(logits, y)                   # 3. loss
        loss.backward()                             # 4. backprop
        optimizer.step()                            # 5. update weights

    model.eval()                                    # dropout off, BN running stats
    correct = total = 0
    with torch.no_grad():                           # no graph, less memory
        for x, y in val_loader:
            x, y = x.to(device), y.to(device)
            preds = model(x).argmax(dim=1)
            correct += (preds == y).sum().item()
            total += y.numel()
    print(f"epoch {epoch}: val acc {correct / total:.3f}")

torch.save({"model": model.state_dict(), "optimizer": optimizer.state_dict()}, "ckpt.pt")`
            },
            {
              title: "Autograd on a scalar",
              src: `import torch

x = torch.tensor(3.0, requires_grad=True)
y = x ** 2 + 2 * x          # dy/dx = 2x + 2
y.backward()
print(x.grad)               # tensor(8.)

y2 = x ** 2
y2.backward()
print(x.grad)               # tensor(14.)  -> 8 + 6, gradients accumulate!`
            }
          ],
          tips: [
            "Use `loss.item()` when logging. Appending the `loss` tensor itself to a list keeps every graph alive and leaks memory.",
            "Calling `model.eval()` once and forgetting `model.train()` before the next epoch silently disables dropout for the rest of training."
          ],
          qa: [
            ["Walk me through a PyTorch training step.", "For each batch: move data to the device, `optimizer.zero_grad()` to clear old gradients, run the **forward** pass, compute the **loss**, call `loss.backward()` so autograd fills `.grad` for every parameter, then `optimizer.step()` to update weights (and `scheduler.step()` if stepping per iteration). Wrap it with `model.train()` before training and `model.eval()` + `torch.no_grad()` for validation."],
            ["What is the difference between `model.eval()` and `torch.no_grad()`?", "`model.eval()` changes **layer behaviour**: dropout is disabled and BatchNorm uses running statistics. `torch.no_grad()` turns off **gradient tracking** so no graph is built, which saves memory and time. They are independent; for evaluation you want both."],
            ["Why do we call `optimizer.zero_grad()`?", "PyTorch **accumulates** gradients into `.grad` on each `backward()` call. Without zeroing, each step would use the sum of all previous gradients. Accumulation is intentional so that gradient accumulation over micro-batches is easy."],
            ["`torch.no_grad()` vs `torch.inference_mode()`?", "Both disable gradient tracking. **`inference_mode`** goes further by also skipping version counting and view tracking, so it is a bit faster, but tensors created inside it cannot later be used in autograd. Use it for pure inference; use `no_grad` when outputs may be used in training later."]
          ]
        },
        {
          id: "transfer-learning", t: "Transfer learning & fine-tuning", level: "mid",
          tldr: "Start from a model pretrained on a big dataset, replace the head, then train only the head (feature extraction) or the whole network with a small LR (fine-tuning).",
          points: [
            "Early layers learn **generic features** (edges, textures, syntax); later layers are task-specific. Reusing them gives good results with little data and compute.",
            "**Feature extraction**: freeze the backbone (`requires_grad=False`), train only the new head. Best for small datasets similar to the pretraining data.",
            "**Fine-tuning**: unfreeze some or all layers and train with a **small LR** (often 10–100x lower for the backbone than for the head) to avoid destroying pretrained weights (**catastrophic forgetting**).",
            "Common schedule: train head first, then unfreeze top blocks gradually (**gradual unfreezing**), using discriminative LRs per layer group.",
            "Use the **same preprocessing** as pretraining (input size, normalisation mean/std, tokenizer).",
            "For large language models, **parameter-efficient fine-tuning** (LoRA, adapters) trains a small number of extra weights instead of the full model."
          ],
          table: {
            title: "Strategy by data situation",
            head: ["Your data", "Similar to pretraining", "Different from pretraining"],
            rows: [
              ["Small", "Freeze backbone, train head", "Freeze early layers, fine-tune top layers carefully"],
              ["Large", "Fine-tune everything, small LR", "Fine-tune everything (or train from scratch)"]
            ]
          },
          code: {
            title: "PyTorch: fine-tune a pretrained ResNet-18",
            src: `import torch
import torch.nn as nn
from torchvision.models import resnet18, ResNet18_Weights

weights = ResNet18_Weights.DEFAULT
model = resnet18(weights=weights)
preprocess = weights.transforms()                  # matching resize + normalisation

for p in model.parameters():                       # 1) freeze the backbone
    p.requires_grad = False
model.fc = nn.Linear(model.fc.in_features, 5)      # new head, trainable by default

optimizer = torch.optim.AdamW(model.fc.parameters(), lr=1e-3)
# ... train the head for a few epochs ...

for p in model.layer4.parameters():                # 2) unfreeze the last block
    p.requires_grad = True
optimizer = torch.optim.AdamW([
    {"params": model.layer4.parameters(), "lr": 1e-5},
    {"params": model.fc.parameters(), "lr": 1e-4},
])`
          },
          tips: [
            "Frozen BatchNorm layers still update running stats in `train()` mode. To fully freeze them, put those modules in `eval()` mode too.",
            "Pass only trainable params to the optimiser, or at least make sure frozen ones have `requires_grad=False`."
          ],
          qa: [
            ["What is transfer learning and why does it work?", "**Transfer learning** reuses a model trained on a large dataset (ImageNet, a big text corpus) as the starting point for a new task. It works because the early and middle layers learn **general features** that apply broadly, so the new task needs much less data and compute."],
            ["Feature extraction vs fine-tuning?", "In **feature extraction** the pretrained backbone is frozen and only a new head is trained; it is fast and safe with tiny datasets. In **fine-tuning** some or all pretrained layers are also updated with a small learning rate, which usually gives better accuracy when you have more data or the domain differs."],
            ["You fine-tune with LR 1e-2 and accuracy collapses. Why?", "The large updates wiped out the useful pretrained weights (**catastrophic forgetting**), especially while the random new head sends large, noisy gradients. Train the head first, then unfreeze with a much smaller LR (1e-5 to 1e-4), possibly with warmup and layer-wise LRs."]
          ]
        },
        {
          id: "gpu-mixed-precision", t: "GPUs & mixed precision", level: "adv",
          tldr: "GPUs run the massive parallel matrix multiplies deep learning needs. Mixed precision runs most ops in fp16/bf16 for speed and memory, keeping sensitive parts in fp32.",
          points: [
            "Training is dominated by **matrix multiplies and convolutions**, which GPUs parallelise across thousands of cores; **Tensor Cores** accelerate low-precision matmuls further.",
            "Bottlenecks besides compute: **GPU memory** (weights, activations, gradients, optimiser state) and **data loading** (CPU-bound augmentation, slow disks).",
            "**Mixed precision (AMP)**: `torch.autocast` runs matmuls/convs in fp16 or bf16 and keeps reductions and losses in fp32. Master weights stay fp32.",
            "**fp16** has a small exponent range, so tiny gradients underflow to 0. **Loss scaling** (`GradScaler`) multiplies the loss before backward and unscales before the step, skipping steps with inf/NaN.",
            "**bf16** has the same exponent range as fp32 (less mantissa), so it usually needs **no loss scaling**; it is preferred on Ampere+ GPUs and TPUs.",
            "Scaling further: **DDP** (data parallel, one model copy per GPU), **FSDP/ZeRO** (shard params, grads and optimiser state), gradient checkpointing, and `torch.compile`."
          ],
          table: {
            head: ["Format", "Bits (exp/mantissa)", "Range", "Needs loss scaling?"],
            rows: [
              ["fp32", "8 / 23", "~1e−38 to ~3e38", "No"],
              ["fp16", "5 / 10", "~6e−8 (subnormal) to 65504", "Yes"],
              ["bf16", "8 / 7", "Same as fp32", "Usually no"]
            ]
          },
          code: {
            title: "PyTorch AMP with fp16 and GradScaler",
            src: `import torch

scaler = torch.amp.GradScaler("cuda")

for x, y in train_loader:
    x, y = x.cuda(non_blocking=True), y.cuda(non_blocking=True)
    optimizer.zero_grad(set_to_none=True)
    with torch.autocast(device_type="cuda", dtype=torch.float16):
        loss = loss_fn(model(x), y)         # forward + loss in mixed precision
    scaler.scale(loss).backward()          # backward outside autocast
    scaler.unscale_(optimizer)             # so clipping sees true gradient values
    torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
    scaler.step(optimizer)                 # skips the step if grads have inf/NaN
    scaler.update()

# With bf16: use dtype=torch.bfloat16 and drop the scaler entirely.`
          },
          tips: [
            "Do not call `.half()` on the model when using autocast; autocast picks the dtype per op.",
            "`torch.cuda.amp.autocast` and `torch.cuda.amp.GradScaler` are deprecated; use `torch.autocast(\"cuda\")` and `torch.amp.GradScaler(\"cuda\")`."
          ],
          qa: [
            ["Why are GPUs so much faster than CPUs for deep learning?", "Neural network workloads are dominated by **large matrix multiplications** that are embarrassingly parallel. GPUs have thousands of simpler cores, very high memory bandwidth and dedicated **Tensor Cores** for low-precision matmuls, while CPUs have a few powerful cores optimised for sequential, branchy code."],
            ["What is mixed precision training and why does fp16 need loss scaling?", "**Mixed precision** runs most compute in 16-bit floats for ~2x speed and half the activation memory, while keeping master weights and numerically sensitive ops in fp32. fp16 can only represent values down to about 6e−8, so many small gradients would **underflow to zero**. **Loss scaling** multiplies the loss so gradients stay representable, then divides them back before the update."],
            ["fp16 vs bf16?", "Both are 16 bits. **fp16** has more mantissa (precision) but a narrow exponent range, so it needs loss scaling. **bf16** keeps fp32's 8-bit exponent (same range) with less precision, so it rarely overflows or underflows and usually trains without a scaler. Prefer bf16 when the hardware supports it."],
            ["Your model does not fit in GPU memory. What are your options?", "Lower the batch size and use **gradient accumulation**; use **mixed precision**; enable **gradient checkpointing**; use a memory-light optimiser or 8-bit optimiser states; shard with **FSDP/ZeRO** across GPUs; or use parameter-efficient fine-tuning (LoRA) so only a small set of weights needs gradients and optimiser state."]
          ]
        },
        {
          id: "debugging-training", t: "Debugging training: loss not decreasing", level: "mid",
          tldr: "Most training failures are bugs in data, shapes, loss setup or learning rate. Check them systematically, starting by overfitting one small batch.",
          points: [
            "**Overfit a single batch first.** A correct model and pipeline should drive training loss near 0 on ~10–100 examples. If it cannot, the bug is in the code, not the data size.",
            "Check the **initial loss**: for C balanced classes, CE should start near `ln(C)` (≈2.30 for 10 classes). Much higher means bad init or wrong logits scale.",
            "Inspect the **data**: visualise inputs after transforms, confirm labels match inputs, check normalisation, shuffling, and class balance.",
            "Check **shapes and loss setup**: logits vs probabilities, target dtype, softmax applied twice, `(N, C)` vs `(N, C, ...)` mix-ups, broadcasting in MSE (`(N,1)` vs `(N,)`).",
            "**Learning rate**: try a few values on a log scale; NaN usually means too high or a bad op (log 0, division by 0). Also check `zero_grad()`, `model.train()`, and that the optimiser has the right params.",
            "Monitor **gradient norms** and activation statistics per layer; plot train and val curves together to separate underfitting from overfitting."
          ],
          table: {
            title: "Symptom → likely cause",
            head: ["Symptom", "Likely cause", "First thing to try"],
            rows: [
              ["Loss flat from the start", "LR too low, frozen params, dead ReLUs, bug in labels", "Overfit one batch; check `requires_grad` and optimiser params"],
              ["Loss NaN / inf", "LR too high, log(0), bad input, fp16 overflow", "Lower LR, clip grads, use fused losses, check data"],
              ["Loss oscillates wildly", "LR too high, batch too small", "Lower LR, add warmup, larger batch"],
              ["Train ↓, val ↑", "Overfitting", "Regularise, augment, early stop"],
              ["Train and val both high", "Underfitting", "Bigger model, train longer, higher LR, fewer constraints"],
              ["Val better than train", "Dropout/augmentation only in training, or leakage", "Normal if small; check for leakage if large"]
            ]
          },
          code: {
            title: "PyTorch: overfit-one-batch sanity check",
            src: `import math
import torch

x, y = next(iter(train_loader))
x, y = x.to(device), y.to(device)
model.train()

with torch.no_grad():
    print("initial loss", loss_fn(model(x), y).item(), "expected ~", math.log(num_classes))

for step in range(300):
    optimizer.zero_grad()
    loss = loss_fn(model(x), y)
    loss.backward()
    if step % 50 == 0:
        grad_norm = torch.norm(torch.stack([p.grad.norm() for p in model.parameters()
                                            if p.grad is not None]))
        print(step, round(loss.item(), 4), "grad norm", round(grad_norm.item(), 4))
    optimizer.step()
# Expect loss -> ~0. If not: check labels, shapes, loss inputs, LR, frozen layers.`
          },
          tips: [
            "Change one thing at a time and keep a fixed seed while debugging, so differences come from your change.",
            "`torch.autograd.set_detect_anomaly(True)` helps locate the op that produced a NaN in backward (slow; use only while debugging)."
          ],
          qa: [
            ["Your training loss is not decreasing. How do you debug it?", "I go step by step. First, check the **initial loss** matches expectations (about `ln(C)` for classification). Second, try to **overfit one small batch**; if that fails it is a code bug. Then I check the data and labels visually, the loss setup (logits vs probabilities, target types), that `zero_grad`, `backward` and `step` are all called and the optimiser holds the right parameters, and finally sweep the **learning rate** and look at gradient norms per layer."],
            ["Loss becomes NaN after a few hundred steps. What do you check?", "Most likely **exploding values**: lower the LR, add warmup and **gradient clipping**. Check for `log(0)` or division by zero (use `WithLogits` losses and an `eps`), bad inputs containing NaN/inf, and fp16 overflow (use GradScaler or bf16). `set_detect_anomaly` can point to the failing op."],
            ["Validation accuracy is higher than training accuracy. Is that a bug?", "Not necessarily. **Dropout** and heavy **augmentation** are active only during training, and training metrics are averaged over an epoch while the model was still improving. If the gap is large, check for **data leakage** or an easier validation set."]
          ]
        }
      ]
    }
  ]
});
