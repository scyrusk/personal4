// Admin form for adding and editing an award (awards/new, awards/edit).
class AwardForm extends React.Component {
  constructor(props) {
    super(props);
    var a = props.award || {};
    this.state = {
      year:     a.year != null ? String(a.year) : '',
      body:     a.body || '',
      pinned:   !!a.pinned,
      paper_id: a.paper ? a.paper.id : ''
    };
    this._handleSubmit = this._handleSubmit.bind(this);
    this._set = this._set.bind(this);
  }

  _set(field) {
    var self = this;
    return function(value) { var u = {}; u[field] = value; self.setState(u); };
  }

  _handleSubmit(e) {
    e.preventDefault();
    var s = this.state;
    var award = {
      award: {
        year:     s.year,
        body:     s.body,
        pinned:   s.pinned,
        paper_id: s.paper_id
      }
    };

    $.ajax({
      url: this.props.url,
      dataType: 'json',
      type: this.props.action,
      data: award,
      success: function(data) { window.location.href = "/"; }.bind(this),
      error: function(xhr, status, err) { console.error(this.props.url, status, err.toString()); }.bind(this)
    });

    return false;
  }

  render() {
    var s = this.state;
    var paperOptions = this.props.papers.map(function(paper) {
      return { value: paper.id, rendered: paper.title };
    });
    return (
      <form className="paper-form form-horizontal" onSubmit={this._handleSubmit}>
        <InputField name="Year"   type="number" value={s.year}     onChange={this._set('year')} />
        <InputField name="Body"   type="text"   value={s.body}     onChange={this._set('body')} />
        <SelectField name="Paper" options={paperOptions}  value={s.paper_id} onChange={this._set('paper_id')} />
        <Checkbox name="Pinned" label="Pinned?" checked={s.pinned} onChange={this._set('pinned')} />
        <SubmitButton/>
      </form>
    );
  }
}
